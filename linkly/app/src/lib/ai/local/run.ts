"use client";
// Runs one Linkly AI task on the on-device model, with the same instructions, JSON repair and
// validation the server models use.
import type { Task, TaskIn, TaskOut } from "../schemas";
import { PERSONA, TASK_PROMPTS, temperatureFor } from "../prompts";
import { parseTaskOutput, schemaFor } from "../json";
import { generateLocal } from "./engine";
import { localChat } from "./chat";

/** Most new tokens a reply may need (keeps a small model from rambling, and from stopping short). */
export function maxTokensFor(task: Task): number {
  if (task === "extract" || task === "exam" || task === "generate") return 2600;
  if (task === "diagram" || task === "sketch" || task === "walkthrough" || task === "suggest") return 1600;
  if (task === "summary" || task === "summaryFeedback" || task === "explain" || task === "mark") return 1000;
  return 700;
}

function systemText(task: Task): string {
  return `${PERSONA}\n\nTASK:\n${TASK_PROMPTS[task]}\n\nRespond with one JSON object only (no markdown, no comments), matching this JSON schema:\n${JSON.stringify(schemaFor(task))}`;
}

/** Tasks whose whole answer is one piece of text, and the field it goes in. */
const PLAIN_TEXT: Partial<Record<Task, string>> = { question: "question", summary: "summary" };

export async function runLocal<T extends Task>(task: T, input: TaskIn<T>, signal?: AbortSignal): Promise<TaskOut<T>> {
  // Reading photos needs a model that sees images; the device's text reader handles those instead.
  if (task === "transcribe") throw new Error("Photos are read by the device's text reader.");
  // Talk gets short, concrete steps built for small models, with its rules enforced in code.
  if (task === "chat") {
    return (await localChat(input as TaskIn<"chat">, (system, user, maxTokens, temperature) => generateLocal(system, user, { maxTokens, temperature, signal }))) as TaskOut<T>;
  }
  const system = systemText(task);
  const user = `INPUT (JSON):\n${JSON.stringify(input)}`;
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await generateLocal(system, attempt ? `${user}\n\nReply with the JSON object only. Keep it short and complete.` : user, {
      maxTokens: maxTokensFor(task),
      // A retry samples a little so it doesn't repeat the same mistake.
      temperature: attempt ? Math.max(0.5, temperatureFor(task)) : temperatureFor(task),
      signal,
    });
    try {
      return parseTaskOutput(task, text);
    } catch (e) {
      lastErr = e;
      // Single-text answers (a question, the key points): small models often skip the JSON. Plain text is fine.
      const field = PLAIN_TEXT[task];
      const plain = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      if (field && plain && !plain.startsWith("{")) return parseTaskOutput(task, JSON.stringify({ [field]: plain }));
    }
  }
  throw lastErr instanceof Error ? new Error("The on-device AI got confused. Please try again.") : lastErr;
}
