// One way to run a Stickwell AI task on any model (Gemini on the server or with the student's own key,
// Ollama, the on-device model): the same instructions, JSON repair, checks and second tries everywhere.
// A provider only has to answer one request: see Complete.
import { z } from "zod";
import { askWithRetries, schemaFor } from "./json";
import { chatPrompt, GENERATE_NOTES_PLAIN, NOTE_TAKER, NOTES_TERMS, NOTES_WRAP, notesPrompt, PERSONA, TASK_PROMPTS, temperatureFor } from "./prompts";
import { NotesIn, type Task, type TaskIn, type TaskOut } from "./schemas";
import { guideProblems, readGuideText } from "../studyGuide";

export interface Ask {
  system: string;
  user: string;
  temperature: number;
  maxTokens: number;
  /** The reply must be JSON matching this schema. Absent: plain text. */
  schema?: Record<string, unknown>;
  image?: { mimeType: string; data: string };
  /** A second try: the model's earlier reply and what was wrong with it. */
  retry?: { text: string; problem: string };
}
export type Complete = (ask: Ask) => Promise<string>;

/** Most new tokens a reply may need (keeps a small model from rambling, and from stopping short). */
export function maxTokensFor(task: Task): number {
  if (task === "notes") return 3200;
  if (task === "extract" || task === "exam") return 2600;
  // 800 words of plain notes, or 12-16 cards.
  if (task === "generate") return 2200;
  if (task === "flashcards" || task === "quiz") return 1800;
  if (task === "diagram" || task === "sketch" || task === "walkthrough" || task === "suggest") return 1600;
  if (task === "summary" || task === "summaryFeedback" || task === "explain" || task === "mark" || task === "recap") return 1000;
  return 700;
}

export interface RunOptions {
  /** Put the JSON schema in the instructions (models with no JSON mode of their own). */
  embedSchema?: boolean;
  /** Sample a little more on a second try, so a small model doesn't repeat its mistake. */
  warmRetry?: boolean;
  /** Tasks whose whole answer is one piece of text may come back without the JSON around it. */
  loosePlain?: boolean;
  /** Scale the reply budget (on-device models get less room). */
  tokens?: (task: Task) => number;
}

/** Tasks whose whole answer is one piece of text, and the field it goes in. */
const ONE_TEXT: Partial<Record<Task, string>> = { question: "question", summary: "summary" };

export async function runWithModel<T extends Task>(complete: Complete, task: T, input: TaskIn<T>, opts: RunOptions = {}): Promise<TaskOut<T>> {
  const maxTokens = (opts.tokens ?? maxTokensFor)(task);
  if (task === "notes") return (await writeNotes(complete, NotesIn.parse(input), maxTokens)) as TaskOut<T>;
  if (task === "generate") return (await writeTopicNotes(complete, input as TaskIn<"generate">, maxTokens)) as TaskOut<T>;

  const schema = schemaFor(task);
  const system = `${PERSONA}\n\nTASK:\n${task === "chat" ? chatPrompt(input as TaskIn<"chat">) : TASK_PROMPTS[task]}\n\n${
    opts.embedSchema ? `Respond with one JSON object only (no markdown, no comments), matching this JSON schema:\n${JSON.stringify(schema)}` : "Respond with JSON only, matching the schema."
  }`;
  const image = task === "transcribe" ? { mimeType: (input as TaskIn<"transcribe">).mimeType, data: (input as TaskIn<"transcribe">).dataBase64 } : undefined;
  const user = image ? "Transcribe these notes." : `INPUT (JSON):\n${JSON.stringify(input)}`;
  const temperature = temperatureFor(task);
  return askWithRetries(task, input, async (retry, attempt) => {
    const text = await complete({ system, user, schema, image, maxTokens, temperature: attempt && opts.warmRetry ? Math.max(0.5, temperature) : temperature, retry: retry ?? undefined });
    const field = opts.loosePlain ? ONE_TEXT[task] : undefined;
    const plain = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
    return field && plain && !plain.startsWith("{") ? JSON.stringify({ [field]: plain }) : text;
  });
}

const wordCount = (t: string) => t.split(/\s+/).filter(Boolean).length;

/** A study guide from a source, as plain text. Asked again (saying what was wrong) when it falls short. */
async function writeNotes(complete: Complete, input: z.infer<typeof NotesIn>, maxTokens: number): Promise<TaskOut<"notes">> {
  const wrap = input.part?.n === 0;
  if (input.want === "terms") {
    // A short, single job: small models do it well even when the full notes came back without the list.
    const text = await complete({ system: `${NOTE_TAKER}\n\n${NOTES_TERMS}`, user: `NOTES:\n${input.source}`, temperature: 0.2, maxTokens: 500 });
    const lines = readGuideText(text)
      .guide.split("\n")
      .filter((l) => /^\s*(?:[-*]|\d+[.)])\s+\S.*(?::|\s[–—-]\s)/.test(l));
    return { title: "", subject: "", guide: lines.length ? `## Key terms\n${lines.join("\n")}` : "" };
  }
  const system = `${NOTE_TAKER}\n\n${wrap ? NOTES_WRAP : notesPrompt(input.kind, input.part, input.level)}`;
  const user = wrap ? `OUTLINE:\n${input.source}` : `${input.title ? `Working title: ${input.title}\n\n` : ""}SOURCE:\n${input.source}`;
  const sourceWords = wordCount(input.source);
  let best = null as TaskOut<"notes"> | null;
  let retry: Ask["retry"];
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await complete({ system, user, temperature: attempt ? 0.5 : temperatureFor("notes"), maxTokens: wrap ? 300 : maxTokens, retry });
    // A part with nothing to learn in it (the model was told to say so).
    if (input.part && !wrap && /^\W*nothing\W*$/i.test(text.replace(/<think>[\s\S]*?<\/think>/g, ""))) return { title: "", subject: "", guide: "" };
    const out = readGuideText(text);
    if (wrap) {
      // The three lines come back as "Title / Subject / In short": the last is all that's left in the text.
      const short = out.guide.replace(/^>\s*\*\*In short:\*\*\s*/i, "").replace(/^in short\s*:\s*/i, "").trim();
      return { title: out.title, subject: out.subject, guide: short };
    }
    if (!best || wordCount(out.guide) > wordCount(best.guide)) best = { ...out, title: out.title || best?.title || "", subject: out.subject || best?.subject || "" };
    const problems = guideProblems(out.guide, sourceWords);
    if (!problems.length) break;
    retry = { text, problem: `Those notes fall short: ${problems.join("; ")}. Write the complete notes again in the same shape.` };
  }
  if (!best || wordCount(best.guide) < Math.min(40, sourceWords / 2)) throw new Error("The AI couldn't write notes from that. Please try again.");
  return best;
}

/** Study notes for a topic the student named (no source), in the same shape. */
async function writeTopicNotes(complete: Complete, input: TaskIn<"generate">, maxTokens: number): Promise<TaskOut<"generate">> {
  const system = `${NOTE_TAKER}\n\n${GENERATE_NOTES_PLAIN}`;
  const user = `TOPIC: ${input.topic}\nlevel: ${input.level ?? "course"}\nreading: ${input.reading ?? "standard"}`;
  let best = null as TaskOut<"generate"> | null;
  let retry: Ask["retry"];
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await complete({ system, user, temperature: 0.6, maxTokens, retry });
    const out = readGuideText(text);
    if (!best || out.guide.length > best.notes.length) best = { title: out.title || best?.title || "", subject: out.subject || best?.subject || "", notes: out.guide };
    if (wordCount(out.guide) >= 250) break;
    retry = { text, problem: 'Far too short. Write the full 500-900 words this time, with 3-6 "## " sections, key terms and check questions.' };
  }
  if (!best || best.notes.length < 80) throw new Error("The AI couldn't write notes for that topic. Please try again.");
  return best;
}
