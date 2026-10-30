import "server-only";
import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { TASKS, type Task, type TaskIn, type TaskOut } from "./schemas";
import { PERSONA, TASK_PROMPTS } from "./prompts";

let client: GoogleGenAI | null = null;
function ai() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  return client;
}

/** Strip JSON-schema keywords Gemini doesn't accept. */
function schemaFor(task: Task): unknown {
  const raw = z.toJSONSchema(TASKS[task].out) as Record<string, unknown>;
  const clean = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(clean);
    if (node && typeof node === "object") {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node)) {
        if (k === "$schema" || k === "additionalProperties") continue;
        out[k] = clean(v);
      }
      return out;
    }
    return node;
  };
  return clean(raw);
}

export async function runGemini<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const system = `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}\n\nRespond with JSON only, matching the schema.`;

  let contents: unknown;
  if (task === "transcribe") {
    const t = input as TaskIn<"transcribe">;
    contents = [{ role: "user", parts: [{ inlineData: { mimeType: t.mimeType, data: t.dataBase64 } }, { text: "Transcribe these notes." }] }];
  } else {
    contents = [{ role: "user", parts: [{ text: `INPUT (JSON):\n${JSON.stringify(input)}` }] }];
  }

  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await ai().models.generateContent({
        model,
        contents: contents as never,
        config: {
          systemInstruction: system,
          responseMimeType: "application/json",
          responseJsonSchema: schemaFor(task),
          temperature: task === "grade" ? 0.2 : 0.6,
        },
      });
      const parsed = TASKS[task].out.parse(JSON.parse(res.text ?? "{}"));
      return parsed as TaskOut<T>;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
