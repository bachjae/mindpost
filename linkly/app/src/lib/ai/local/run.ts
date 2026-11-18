"use client";
// Runs one Linkly AI task on the on-device model, with the same instructions, JSON repair and
// validation the server models use.
import type { Task, TaskIn, TaskOut } from "../schemas";
import { GENERATE_NOTES_PLAIN, PERSONA, TASK_PROMPTS, temperatureFor } from "../prompts";
import { askWithRetries, schemaFor } from "../json";
import { generateLocal } from "./engine";
import { localChat } from "./chat";

/** Most new tokens a reply may need (keeps a small model from rambling, and from stopping short). */
export function maxTokensFor(task: Task): number {
  if (task === "extract" || task === "exam") return 2600;
  // 800 words of plain notes, or 12-16 cards.
  if (task === "generate" || task === "flashcards") return 1800;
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
  if (task === "generate") return (await generateNotes(input as TaskIn<"generate">, signal)) as TaskOut<T>;
  const system = systemText(task);
  const user = `INPUT (JSON):\n${JSON.stringify(input)}`;
  let deviceErr: unknown;
  try {
    return await askWithRetries(task, input, async (retry, attempt) => {
      const text = await generateLocal(system, retry ? `${user}\n\nYour last reply:\n${retry.text.slice(0, 3000)}\n\n${retry.problem}` : user, {
        maxTokens: maxTokensFor(task),
        // A retry samples a little so it doesn't repeat the same mistake.
        temperature: attempt ? Math.max(0.5, temperatureFor(task)) : temperatureFor(task),
        signal,
      }).catch((e: unknown) => {
        deviceErr = e;
        throw e;
      });
      // Single-text answers (a question, the key points): small models often skip the JSON. Plain text is fine.
      const field = PLAIN_TEXT[task];
      const plain = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
      return field && plain && !plain.startsWith("{") ? JSON.stringify({ [field]: plain }) : text;
    });
  } catch (e) {
    // The device's own problems (stopped, out of memory) are shown as they are; unusable answers get one plain message.
    if (e === deviceErr) throw e;
    throw new Error("The on-device AI got confused. Please try again.");
  }
}

/** "Title: …" / "Subject: …" header lines, then the notes. */
export function readPlainNotes(text: string): TaskOut<"generate"> {
  const clean = text.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/^```\w*\n?|```$/gm, "").trim();
  const title = clean.match(/^[\s#]*\**title\**\s*:\s*(.+)$/im)?.[1]?.replace(/\*+/g, "").trim() ?? "";
  const subject = clean.match(/^[\s#]*\**subject\**\s*:\s*(.+)$/im)?.[1]?.replace(/\*+/g, "").trim() ?? "";
  const notes = clean
    .split("\n")
    .filter((l) => !/^[\s#]*\**(title|subject)\**\s*:/i.test(l))
    .map((l) => l.replace(/\*\*(.+?)\*\*/g, "$1").replace(/^\s*(#+\s*)+/, "## ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  // A model that copies a placeholder ("<a short title>") has given no title at all.
  const real = (x: string) => (/^<.*>$|^\[.*\]$/.test(x) ? "" : x);
  return { title: real(title).slice(0, 80), subject: real(subject).slice(0, 60), notes };
}

/** Study notes for a topic, written as plain text (small models cut long text short inside JSON). */
async function generateNotes(input: TaskIn<"generate">, signal?: AbortSignal): Promise<TaskOut<"generate">> {
  const system = `${PERSONA}\n\nTASK:\n${GENERATE_NOTES_PLAIN}`;
  const user = `Topic: ${input.topic}\nlevel: ${input.level ?? "course"}`;
  let best: TaskOut<"generate"> | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await generateLocal(system, attempt ? `${user}\n\nWrite the full 400-800 words this time, with 3-5 "## " sections.` : user, {
      maxTokens: maxTokensFor("generate"),
      temperature: 0.6,
      signal,
    });
    const out = readPlainNotes(text);
    if (!best || out.notes.length > best.notes.length) best = out;
    if (out.notes.split(/\s+/).length >= 250) break;
  }
  if (!best || best.notes.length < 80) throw new Error("The on-device AI got confused. Please try again.");
  return best;
}
