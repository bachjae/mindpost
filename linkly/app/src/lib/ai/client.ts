"use client";
import type { Level, Task, TaskIn, TaskOut } from "./schemas";
import { apiUrl, APP_BUILD } from "../api";
import { usableCard, usableQuestion } from "./json";
import { geminiError, geminiKey } from "./key";
import { dropChatter, guideSource, markTerms, mergeGuides, missedParts, parseGuide } from "../studyGuide";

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
    const { runLocal } = await import("./local/run");
    try {
      return await runLocal(task, input);
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new AiError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
  }
  // The student's own Gemini key: straight from this device to Google.
  const key = geminiKey();
  if (key) {
    const [{ TASKS }, { runGeminiWith, GEMINI_DEFAULT_MODEL }] = await Promise.all([import("./schemas"), import("./gemini-core")]);
    const parsed = TASKS[task].in.safeParse(input);
    if (!parsed.success) throw new AiError("Something went wrong. Please try again.");
    try {
      return await runGeminiWith(key, GEMINI_DEFAULT_MODEL, task, parsed.data as TaskIn<T>);
    } catch (e) {
      const err = geminiError(e);
      throw new AiError(err.message, err.status);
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
  if (!res.ok) throw new AiError(data.error ?? "Something went wrong. Please try again.", res.status);
  return data as TaskOut<T>;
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
      for (const line of para.split("\n")) {
        // A line longer than one request (a transcript with no breaks): cut after a sentence, else at a space.
        let rest = line;
        while (rest.length > max) {
          const win = rest.slice(0, max);
          const sentence = Math.max(win.lastIndexOf(". "), win.lastIndexOf("? "), win.lastIndexOf("! "));
          const cut = sentence > max * 0.5 ? sentence + 1 : win.lastIndexOf(" ") > max * 0.5 ? win.lastIndexOf(" ") : max;
          pieces.push(rest.slice(0, cut));
          rest = rest.slice(cut).replace(/^ /, "");
        }
        pieces.push(rest);
      }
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
        const r = await callAi("extract", { notes: parts[i], ...(title ? { title } : {}) });
        out.title ||= r.title;
        out.subject ||= r.subject;
        out.maps.push(...r.maps);
        break;
      } catch (e) {
        // The server allows a few big reads a minute: wait and try the same part again.
        if (e instanceof AiError && e.status === 429 && attempt < 8) await wait(15_000);
        // One bad part shouldn't lose the parts already read.
        else if (out.maps.length) break;
        else throw e;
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
export async function flashcardsFor(notes: string, title: string, have: string[] = [], about: { learner?: string; level?: Level } = {}): Promise<{ front: string; back: string }[]> {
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
      const r = await callAi("flashcards", { notes: text, title: title.slice(0, 200), count: Math.max(4, missing), avoid: [...seen].slice(-60).map((f) => f.slice(0, 300)), ...about });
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

/** How capable the AI in use is: decides how much text one request carries. */
export type AiTier = "device" | "small" | "big" | "demo";
let serverMode: Promise<string> | null = null;
export async function aiTier(): Promise<AiTier> {
  if (geminiKey()) return "big";
  const { localAiEnabled } = await import("./local/engine");
  if (localAiEnabled()) return "device";
  serverMode ??= fetch(apiUrl("/api/ai/status"))
    .then((r) => r.json())
    .then((d: { mode?: string }) => d.mode ?? "demo")
    .catch(() => "demo");
  const mode = await serverMode;
  return mode === "gemini" ? "big" : mode === "ollama" ? "small" : "demo";
}

/** Try again while the AI says "too many requests" (free tiers allow a few big reads a minute). */
async function patiently<T>(fn: () => Promise<T>, tries = 8): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof AiError && e.status === 429 && attempt < tries) await wait(15_000);
      else throw e;
    }
  }
}

/** Characters of source one notes request carries, by how capable the model is. */
const NOTES_PART: Record<AiTier, number> = { device: 4_500, small: 7_000, big: 24_000, demo: 60_000 };

type NotesAsk = (input: TaskIn<"notes">) => Promise<TaskOut<"notes">>;

/**
 * The study guide for a source of any length, on any model (`ask` runs one notes request).
 * Long sources are written up a part at a time (each part knows the headings before it) and put together.
 * Then the notes are checked against the source: stretches they left out (small models drop the end of
 * what they read) are written up too and joined on. Last, a guide made of parts is named.
 */
export async function guideWith(
  ask: NotesAsk,
  source: string,
  kind: "notes" | "transcript" | "slides",
  title: string,
  max: number,
  onPart?: (done: number, total: number) => void,
  opts: { fill?: boolean } = {},
): Promise<{ title: string; subject: string; guide: string }> {
  const parts = splitForAi(source, max).filter((p) => p.trim().length >= 20);
  const t = title.slice(0, 200);
  const guides: string[] = [];
  const headings: string[] = [];
  const keep = (raw: string) => {
    // What was said around the lesson (greetings, homework) is not notes, whatever the model let through.
    const guide = kind === "transcript" ? dropChatter(raw) : raw;
    if (!guide.trim()) return; // a part with nothing to learn in it
    guides.push(guide);
    for (const s of parseGuide(guide).sections) if (s.heading && !headings.includes(s.heading)) headings.push(s.heading.slice(0, 200));
  };
  let named: { title: string; subject: string; short: string } | null = null;

  if (parts.length <= 1) {
    onPart?.(0, 1);
    const r = await ask({ source: parts[0] ?? source, kind, title: t });
    keep(r.guide);
    named = { title: r.title, subject: r.subject, short: guides.length ? parseGuide(guides[0]).short : "" };
  } else {
    for (let i = 0; i < parts.length; i++) {
      onPart?.(i, parts.length);
      try {
        keep((await ask({ source: parts[i], kind, title: t, part: { n: i + 1, of: parts.length, before: headings.slice(-20) } })).guide);
      } catch (e) {
        // One bad part shouldn't lose the parts already written.
        if (!guides.length && i === parts.length - 1) throw e;
      }
    }
  }
  if (!guides.length) throw new AiError("The AI couldn't write notes from that. Please try again.");

  // What did the notes leave out? Write that up as well (once; a second look rarely finds more).
  if (opts.fill !== false) {
    const missed = missedParts(source, mergeGuides(guides))
      .filter((m) => m.split(/\s+/).length >= 40)
      .slice(0, 4);
    const main = guides.length;
    const early: string[] = [];
    for (let i = 0; i < missed.length; i++) {
      onPart?.(Math.max(1, parts.length) + i, Math.max(1, parts.length) + missed.length);
      if (missed[i].trim().length < 20) continue;
      try {
        const total = Math.max(2, parts.length + 1);
        keep((await ask({ source: missed[i].slice(0, max), kind, title: t, part: { n: total, of: total, before: headings.slice(-20) } })).guide);
        // What was left out of the very start of the source belongs at the start of the notes.
        if (guides.length > main + early.length && source.indexOf(missed[i].slice(0, 60)) < source.length * 0.12) early.push(guides.pop()!);
      } catch {
        /* the notes stand as they are */
      }
    }
    guides.unshift(...early);
  }
  onPart?.(1, 1);

  // Notes without their key terms (small models leave the list out): ask for just those.
  if (parseGuide(mergeGuides(guides)).terms.length < 3) {
    const r = await ask({ source: guideSource(mergeGuides(guides)).slice(0, max).padEnd(20, " "), kind, title: t, want: "terms" }).catch(() => null);
    if (r?.guide) keep(r.guide);
  }

  // Parts have no name of their own, and a model may leave out the overview or the subject: ask for those in a line each.
  if (!named || !named.short || !named.subject) {
    const had = named;
    const g = parseGuide(mergeGuides(guides));
    const outline = [...g.sections.map((s) => `## ${s.heading}\n${s.body.split("\n").slice(0, 2).join("\n")}`), g.terms.length ? `Key terms: ${g.terms.map((x) => x.term).join(", ")}` : ""].join("\n").slice(0, 6_000);
    const r = await ask({ source: outline.padEnd(20, " "), kind, title: t, part: { n: 0, of: Math.max(1, parts.length) } }).catch(() => null);
    named = { title: had?.title || r?.title || "", subject: had?.subject || r?.subject || "", short: had?.short || r?.guide || "" };
  }
  // Last, the key terms are marked where the notes first use them (models are asked to, and often don't).
  return { title: named.title || title, subject: named.subject, guide: markTerms(mergeGuides(guides, named.short)) };
}

/** The study guide for a source, written by whichever AI is in use. */
export async function guideFor(
  source: string,
  kind: "notes" | "transcript" | "slides",
  title: string,
  onPart?: (done: number, total: number) => void,
  level: Level = "standard",
): Promise<{ title: string; subject: string; guide: string }> {
  const tier = await aiTier();
  // With no model there is nothing to ask twice: the demo tidies the whole text in one go.
  return guideWith((input) => patiently(() => callAi("notes", { ...input, level })), source, kind, title, NOTES_PART[tier], onPart, { fill: tier !== "demo" });
}

/** Multiple-choice questions written from the notes. `have` = questions the student already has. */
export async function quizFor(notes: string, title: string, have: string[] = [], about: { learner?: string; level?: Level } = {}): Promise<{ question: string; options: string[]; answer: number; why: string }[]> {
  const tier = await aiTier();
  const text = notesContext(notes, [title], tier === "device" ? 6_000 : 12_000);
  if (text.trim().length < 20) return [];
  const seen = new Set(have.map((q) => q.trim().toLowerCase()));
  const r = await patiently(() => callAi("quiz", { notes: text, title: title.slice(0, 200), count: tier === "device" ? 6 : 10, avoid: [...seen].slice(-60).map((q) => q.slice(0, 300)), ...about }));
  const out: { question: string; options: string[]; answer: number; why: string }[] = [];
  for (const q of r.questions) {
    const key = q.question.trim().toLowerCase();
    if (!usableQuestion(q) || seen.has(key)) continue;
    seen.add(key);
    out.push({ question: q.question.trim(), options: q.options.map((o) => o.trim()), answer: q.answer, why: q.why.trim() });
  }
  return out;
}
