import "server-only";
import { GoogleGenAI } from "@google/genai";
import { type Task, type TaskIn, type TaskOut } from "./schemas";
import { PERSONA, TASK_PROMPTS, temperatureFor } from "./prompts";
import { parseTaskOutput, schemaFor } from "./json";

let client: GoogleGenAI | null = null;
function ai() {
  if (!client) client = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  return client;
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-flash-latest";
}

/** Gemma models on the Gemini API don't accept system instructions or JSON mode. */
function isGemma(model: string) {
  return /^gemma/i.test(model);
}

export async function runGemini<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const model = geminiModel();
  const gemma = isGemma(model);
  const schema = schemaFor(task);
  const system = gemma
    ? `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}\n\nRespond with one JSON object only (no markdown), matching this JSON schema:\n${JSON.stringify(schema)}`
    : `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}\n\nRespond with JSON only, matching the schema.`;

  const userParts: unknown[] =
    task === "transcribe"
      ? [{ inlineData: { mimeType: (input as TaskIn<"transcribe">).mimeType, data: (input as TaskIn<"transcribe">).dataBase64 } }, { text: "Transcribe these notes." }]
      : [{ text: `INPUT (JSON):\n${JSON.stringify(input)}` }];
  // Gemma: put the instructions at the start of the user turn instead.
  const contents = [{ role: "user", parts: gemma ? [{ text: system }, ...userParts] : userParts }];

  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const res = await ai().models.generateContent({
        model,
        contents: contents as never,
        config: {
          ...(gemma ? {} : { systemInstruction: system, responseMimeType: "application/json", responseJsonSchema: schema }),
          temperature: temperatureFor(task),
        },
      });
      return parseTaskOutput(task, res.text ?? "");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}
