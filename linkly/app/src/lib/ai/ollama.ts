import "server-only";
// Local, free, no-login AI through Ollama (https://ollama.com). Default model: Gemma 4 E4B.
// Uses Ollama's native /api/chat with a JSON schema in `format`, so even small models return valid JSON.
import type { Task, TaskIn, TaskOut } from "./schemas";
import { PERSONA, TASK_PROMPTS } from "./prompts";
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

async function chat(messages: OllamaMessage[], format: unknown, temperature: number): Promise<string> {
  const timeout = Number(process.env.OLLAMA_TIMEOUT_MS) || 180_000;
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: ollamaModel(), messages, format, stream: false, options: { temperature, num_ctx: contextSize(messages) } }),
      signal: AbortSignal.timeout(timeout),
    });
  } catch (e) {
    const reason = e instanceof Error && e.name === "TimeoutError" ? "timed out" : "isn't reachable";
    throw new Error(`Ollama ${reason} at ${baseUrl()}. Is it running? Start it with "ollama serve".`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 404 && /model/i.test(body)) {
      throw new Error(`Ollama doesn't have "${ollamaModel()}" yet. Run: ollama pull ${ollamaModel()}`);
    }
    throw new Error(`Ollama error ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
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
  const temperature = task === "grade" ? 0.2 : 0.6;

  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    let text = "";
    try {
      text = await chat(messages, schema, temperature);
      return parseTaskOutput(task, text);
    } catch (e) {
      lastErr = e;
      // Connection problems won't fix themselves on retry.
      if (e instanceof Error && e.message.startsWith("Ollama")) throw e;
      // Tell the model what was wrong and let it try once more.
      if (text) messages.push({ role: "assistant", content: text }, { role: "user", content: `That JSON was invalid (${(e as Error).message}). Reply again with corrected JSON only.` });
    }
  }
  throw lastErr;
}
