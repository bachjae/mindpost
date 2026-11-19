"use client";
import type { Task, TaskIn, TaskOut } from "./schemas";
import { apiUrl, APP_BUILD } from "../api";
import { usableCard } from "./json";
import { enrichExtract, extractFromNotes } from "./heuristics";

export class AiError extends Error {
  constructor(
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

/**
 * Ask the AI. If the student turned on the free on-device model (Gemma or Qwen), the request never
 * leaves the device; otherwise it goes to the site's server (a hosted model, or the simple demo).
 */
export async function callAi<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const { localAiEnabled } = await import("./local/engine");
  if (localAiEnabled() && task !== "transcribe") {
    const [{ runLocal }, { TASKS }] = await Promise.all([import("./local/run"), import("./schemas")]);
    // Same checks and defaults the server applies, so the on-device prompts see the same input.
    const parsed = TASKS[task].in.safeParse(input);
    if (!parsed.success) throw new AiError("Something went wrong. Please try again.", 400);
    try {
      return await runLocal(task, parsed.data as TaskIn<T>);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new AiError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }
  let res: Response;
  try {
    res = await fetch(apiUrl(`/api/ai/${task}`), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    // The Android app works offline: fall back to the simple built-in AI (no model, word matching).
    if (APP_BUILD) return offline(task, input);
    throw new AiError("You seem to be offline. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AiError(data.error ?? httpMessage(res.status), res.status);
  return data as TaskOut<T>;
}

/**
 * Mark an answer. If the tutor can't be reached (offline, busy, an error), the answer is marked by the simple
 * built-in word matcher instead, so an outage never counts a right answer as wrong in the student's reviews.
 */
export async function gradeAnswer(input: TaskIn<"grade">): Promise<TaskOut<"grade"> & { basic?: boolean }> {
  try {
    return await callAi("grade", input);
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    const out = await offline("grade", input);
    return { ...out, feedback: `${out.feedback} (The tutor couldn't be reached, so this was marked by simple word matching.)`.trim(), basic: true };
  }
}

/** A message for a failed request that came back without one (a timeout or an error page from the host). */
function httpMessage(status: number): string {
  if (status === 504 || status === 408) return "The AI took too long to answer. Please try again (shorter notes are quicker).";
  if (status === 429) return "Too many requests. Try again in a minute.";
  if (status === 413) return "That's too much to send in one go. Try shorter notes.";
  return "Something went wrong. Please try again.";
}

async function offline<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const [{ TASKS }, { runMock }] = await Promise.all([import("./schemas"), import("./mock")]);
  const parsed = TASKS[task].in.safeParse(input);
  if (!parsed.success) throw new AiError("Something went wrong. Please try again.");
  try {
    return await runMock(task, parsed.data as never);
  } catch (e) {
    throw new AiError(e instanceof Error ? e.message : "This needs a connection. Try again when you're online.");
  }
}

/** Keep the notes payload small: the most relevant ~12k chars. */
export function notesContext(notes: string, focus: string[] = [], max = 12_000): string {
  if (notes.length <= max) return notes;
  const paras = notes.split(/\n{2,}|\n(?=[-*•#])/);
  const keys = focus.flatMap((f) => f.toLowerCase().split(/\s+/)).filter((w) => w.length > 3);
  const scored = paras.map((p, i) => ({ p, i, s: keys.reduce((n, k) => n + (p.toLowerCase().includes(k) ? 1 : 0), 0) }));
  const picked = scored.sort((a, b) => b.s - a.s || a.i - b.i);
  let out = "";
  const chosen: typeof picked = [];
  for (const x of picked) {
    if (out.length + x.p.length > max) continue;
    chosen.push(x);
    out += x.p;
  }
  return chosen.sort((a, b) => a.i - b.i).map((x) => x.p).join("\n\n");
}

/** The notes in parts small enough for one AI request, split at paragraph (then line, then hard) breaks. */
export function splitForAi(notes: string, max = 50_000): string[] {
  const pieces: string[] = [];
  for (const para of notes.split(/\n{2,}/)) {
    if (para.length <= max) pieces.push(para);
    else
      for (const line of para.split("\n"))
        for (let i = 0; i < line.length || i === 0; i += max) pieces.push(line.slice(i, i + max));
  }
  const parts: string[] = [];
  let cur = "";
  for (const piece of pieces) {
    if (cur && cur.length + piece.length + 2 > max) {
      parts.push(cur);
      cur = "";
    }
    cur = cur ? `${cur}\n\n${piece}` : piece;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Concept maps for notes of any length: each part is read on its own (waiting out the AI's
 * rate limit between parts when needed), and the maps are put together.
 */
export async function extractAll(notes: string, title: string | undefined, onPart?: (done: number, total: number) => void): Promise<TaskOut<"extract">> {
  // The on-device model reads smaller parts (its memory and speed are smaller than a server's).
  const { localAiEnabled } = await import("./local/engine");
  const parts = splitForAi(notes, localAiEnabled() ? 8_000 : 50_000).filter((p) => p.trim().length >= 20);
  const out: TaskOut<"extract"> = { title: "", subject: "", maps: [] };
  for (let i = 0; i < parts.length; i++) {
    onPart?.(i, parts.length);
    for (let attempt = 0; ; attempt++) {
      try {
        // What the model missed (ideas the notes define, connections they state) is filled in from the notes.
        const r = enrichExtract(await callAi("extract", { notes: parts[i], ...(title ? { title } : {}) }), parts[i]);
        out.title ||= r.title;
        out.subject ||= r.subject;
        out.maps.push(...r.maps);
        break;
      } catch (e) {
        // The server allows a few big reads a minute: wait and try the same part again.
        if (e instanceof AiError && e.status === 429 && attempt < 8) {
          await wait(15_000);
          continue;
        }
        if (e instanceof DOMException && e.name === "AbortError") throw e;
        // Setup problems ("Ollama isn't running") and bad requests are the student's to see, not to paper over.
        const setup = e instanceof AiError && (e.status === 400 || e.status === 413 || /^Ollama/.test(e.message));
        if (setup) throw e;
        // The model's answer couldn't be used (a small on-device model sometimes can't): read this part by rule
        // instead, so the notes still become maps.
        const byRule = extractFromNotes(parts[i], title);
        if (byRule.maps.length) {
          out.title ||= byRule.title;
          out.subject ||= byRule.subject;
          out.maps.push(...byRule.maps);
          break;
        }
        // One bad part shouldn't lose the parts already read.
        if (out.maps.length) break;
        throw e;
      }
    }
  }
  onPart?.(parts.length, parts.length);
  return out;
}

/**
 * Flashcards written from the notes (a step of its own, so every card is grounded in them).
 * Asks once more for the rest when the model writes fewer than wanted. `have` = fronts the student already has.
 */
export async function flashcardsFor(notes: string, title: string, have: string[] = []): Promise<{ front: string; back: string }[]> {
  const { localAiEnabled } = await import("./local/engine");
  const want = localAiEnabled() ? 12 : 16;
  const text = notesContext(notes, [title], localAiEnabled() ? 8_000 : 12_000);
  if (text.trim().length < 20) return [];
  const cards: { front: string; back: string }[] = [];
  const seen = new Set(have.map((f) => f.trim().toLowerCase()));
  const take = (list: { front: string; back: string }[]) => {
    for (const c of list) {
      const key = c.front.trim().toLowerCase();
      if (!usableCard(c) || seen.has(key)) continue;
      seen.add(key);
      cards.push({ front: c.front.trim(), back: c.back.trim() });
    }
  };
  for (let round = 0; round < 2 && cards.length < want; round++) {
    const missing = want - cards.length;
    try {
      const r = await callAi("flashcards", { notes: text, title: title.slice(0, 200), count: Math.max(4, missing), avoid: [...seen].slice(-60).map((f) => f.slice(0, 300)) });
      const before = cards.length;
      take(r.flashcards);
      if (cards.length === before) break; // nothing new: the notes are used up
    } catch (e) {
      if (!cards.length) throw e;
      break;
    }
  }
  return cards;
}
