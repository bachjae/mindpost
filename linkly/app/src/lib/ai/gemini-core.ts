// Gemini, from anywhere: the server (the site's key) or the browser (the student's own free key).
import { GoogleGenAI } from "@google/genai";
import { runWithModel, type Complete } from "./pipeline";
import type { Task, TaskIn, TaskOut } from "./schemas";

export const GEMINI_DEFAULT_MODEL = "gemini-flash-latest";

/** Gemma models on the Gemini API don't accept system instructions or JSON mode. */
function isGemma(model: string) {
  return /^gemma/i.test(model);
}

const clients = new Map<string, GoogleGenAI>();
function client(apiKey: string) {
  let c = clients.get(apiKey);
  if (!c) clients.set(apiKey, (c = new GoogleGenAI({ apiKey })));
  return c;
}

export function geminiComplete(apiKey: string, model: string): Complete {
  const gemma = isGemma(model);
  return async (ask) => {
    const userParts: unknown[] = ask.image ? [{ inlineData: { mimeType: ask.image.mimeType, data: ask.image.data } }, { text: ask.user }] : [{ text: ask.user }];
    // Gemma: the instructions go at the start of the user turn instead.
    const turns: unknown[] = [{ role: "user", parts: gemma ? [{ text: ask.system }, ...userParts] : userParts }];
    if (ask.retry) turns.push({ role: "model", parts: [{ text: ask.retry.text }] }, { role: "user", parts: [{ text: ask.retry.problem }] });
    const send = () =>
      client(apiKey).models.generateContent({
        model,
        contents: turns as never,
        config: {
          ...(gemma ? {} : { systemInstruction: ask.system, ...(ask.schema ? { responseMimeType: "application/json", responseJsonSchema: ask.schema } : {}) }),
          temperature: ask.temperature,
        },
      });
    // A busy or flaky API call is worth one more try (a refused key is not).
    const res = await send().catch((e: unknown) => {
      if (/API key|API_KEY|permission|PERMISSION_DENIED|401|403/i.test(String((e as Error)?.message ?? e))) throw e;
      return send();
    });
    return res.text ?? "";
  };
}

export function runGeminiWith<T extends Task>(apiKey: string, model: string, task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  return runWithModel(geminiComplete(apiKey, model), task, input, { embedSchema: isGemma(model) });
}
