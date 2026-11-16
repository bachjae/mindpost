import "server-only";
// Local, free, no-login AI through Ollama (https://ollama.com). Default model: Gemma 4 E4B.
// Uses Ollama's native /api/chat with a JSON schema in `format`, so even small models return valid JSON.
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import type { Task, TaskIn, TaskOut } from "./schemas";
import { PERSONA, TASK_PROMPTS, temperatureFor } from "./prompts";
import { parseTaskOutput, schemaFor } from "./json";

export const OLLAMA_DEFAULT_MODEL = "gemma4:e4b";

export function ollamaModel(): string {
  return process.env.OLLAMA_MODEL || OLLAMA_DEFAULT_MODEL;
}

function baseUrl(): string {
  return (process.env.OLLAMA_URL || "http://localhost:11434").replace(/\/+$/, "");
}

export interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
  images?: string[];
}

/**
 * Ollama silently drops the start of prompts longer than its context window (often 4k tokens),
 * which would cut off Lin's instructions. Size the window to fit the request plus the reply.
 */
export function contextSize(messages: OllamaMessage[]): number {
  const chars = messages.reduce((n, m) => n + m.content.length, 0);
  const needed = Math.ceil(chars / 3) + 2048;
  const max = Number(process.env.OLLAMA_NUM_CTX) || 32_768;
  let size = 8192;
  while (size < needed && size < max) size *= 2;
  return Math.min(size, max);
}

/** Minutes Ollama may take for one answer. CPU-only computers can need several. */
export function ollamaTimeoutMs(): number {
  return Number(process.env.OLLAMA_TIMEOUT_MS) || 600_000;
}

/**
 * POST JSON with Node's own HTTP client. (Node's fetch gives up after 5 minutes without
 * response headers, and a local model on a slow computer can take longer than that.)
 */
function postJson(url: string, body: unknown, timeoutMs: number): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const send = u.protocol === "https:" ? httpsRequest : httpRequest;
    const payload = JSON.stringify(body);
    const req = send(
      u,
      { method: "POST", headers: { "content-type": "application/json", "content-length": Buffer.byteLength(payload) } },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (c: Buffer) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
        res.on("error", reject);
      },
    );
    req.setTimeout(timeoutMs, () => req.destroy(Object.assign(new Error("timeout"), { code: "ETIMEDOUT" })));
    req.on("error", reject);
    req.end(payload);
  });
}

/** Ollama gave up loading the model into memory. Common on the first call after a restart; a retry is usually fast. */
class OllamaLoadingError extends Error {}

async function chat(messages: OllamaMessage[], format: unknown, temperature: number): Promise<string> {
  const timeout = ollamaTimeoutMs();
  let res: { status: number; text: string };
  try {
    res = await postJson(
      `${baseUrl()}/api/chat`,
      { model: ollamaModel(), messages, format, stream: false, options: { temperature, num_ctx: contextSize(messages) } },
      timeout,
    );
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "ETIMEDOUT") {
      throw new Error(
        `Ollama took longer than ${Math.round(timeout / 60_000)} minutes to answer. On a computer without a GPU, try a smaller model (OLLAMA_MODEL=gemma3:1b) or raise OLLAMA_TIMEOUT_MS.`,
      );
    }
    throw new Error(`Ollama isn't reachable at ${baseUrl()}. Is it running? Start it with "ollama serve".`);
  }
  if (res.status < 200 || res.status >= 300) {
    if (res.status === 404 && /model/i.test(res.text)) {
      throw new Error(`Ollama doesn't have "${ollamaModel()}" yet. Run: ollama pull ${ollamaModel()}`);
    }
    if (/llama-server to start|loading model|failed to load/i.test(res.text)) {
      throw new OllamaLoadingError(`Ollama is still loading "${ollamaModel()}". The first answer after a restart can take a few minutes. Try again.`);
    }
    throw new Error(`Ollama error ${res.status}: ${res.text.slice(0, 200)}`);
  }
  const data = JSON.parse(res.text) as { message?: { content?: string } };
  return data.message?.content ?? "";
}

export async function runOllama<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const schema = schemaFor(task);
  const system = `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}\n\nRespond with one JSON object only, matching this JSON schema:\n${JSON.stringify(schema)}`;
  const user: OllamaMessage =
    task === "transcribe"
      ? { role: "user", content: "Transcribe these notes.", images: [(input as TaskIn<"transcribe">).dataBase64] }
      : { role: "user", content: `INPUT (JSON):\n${JSON.stringify(input)}` };
  const messages: OllamaMessage[] = [{ role: "system", content: system }, user];
  const temperature = temperatureFor(task);

  let lastErr: unknown;
  let reloaded = false;
  for (let i = 0; i < 2; i++) {
    let text = "";
    try {
      text = await chat(messages, schema, temperature);
      return parseTaskOutput(task, text);
    } catch (e) {
      lastErr = e;
      // A cold model load can time out once; the second load is quick.
      if (e instanceof OllamaLoadingError && !reloaded) {
        reloaded = true;
        i--;
        continue;
      }
      // Connection problems won't fix themselves on retry.
      if (e instanceof Error && e.message.startsWith("Ollama")) throw e;
      // Tell the model what was wrong and let it try once more.
      if (text) messages.push({ role: "assistant", content: text }, { role: "user", content: `That JSON was invalid (${(e as Error).message}). Reply again with corrected JSON only.` });
    }
  }
  throw lastErr;
}
