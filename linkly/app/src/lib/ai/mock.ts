// Offline fallback "AI" used when no GEMINI_API_KEY is set (local dev, tests, demo).
// Heuristic, deterministic, and grounded only in the notes.
import type { Task, TaskIn, TaskOut } from "./schemas";
import { LINK_TYPES } from "../types";

const STOP = new Set(
  "a an the and or but if then than so of to in on at by for with from into onto about as is are was were be been being it its this that these those there their they them we you your our i he she his her not no yes do does did done can could would should may might will just also very more most less much many some any each every other such own same both all only into over under between through during before after above below up down out off again further once here when where why how what which who whom whose because while until nor too s t don now get got make made use used using one two three first second new like".split(" "),
);

function sentences(text: string): string[] {
  return text
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/^[-*•\d.)\s]+/, ""))
    .filter((s) => s.length > 3);
}

function words(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z0-9'-]+/g) ?? []).filter((w) => !STOP.has(w) && w.length > 2);
}

function stem(w: string) {
  return w.replace(/(ing|ed|es|s)$/, "");
}

function overlap(a: string, b: string): number {
  const A = new Set(words(a).map(stem));
  const B = new Set(words(b).map(stem));
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}

function bestSentences(notes: string, query: string, k = 2): string[] {
  return sentences(notes)
    .map((s) => ({ s, score: overlap(s, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.s);
}

function quote(s: string) {
  return s.split(/\s+/).slice(0, 20).join(" ");
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function extract(input: TaskIn<"extract">): TaskOut<"extract"> {
  const sents = sentences(input.notes);
  // Candidate concepts: "Term:" / "Term -" definitions, capitalized phrases, frequent words.
  const counts = new Map<string, number>();
  const firstSentence = new Map<string, string>();
  const add = (term: string, s: string, weight = 1) => {
    const t = term.trim().replace(/[^\w\s'-]/g, "").replace(/\s+/g, " ");
    if (t.length < 3 || t.split(" ").length > 4 || STOP.has(t.toLowerCase())) return;
    const key = t.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + weight);
    if (!firstSentence.has(key)) firstSentence.set(key, s);
  };
  for (const s of sents) {
    const def = s.match(/^([A-Za-z][\w\s'-]{2,40}?)\s*(?::| - | – | is | are | means )/);
    if (def) add(def[1], s, 3);
    for (const m of s.matchAll(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,2})\b/g)) add(m[1], s, 1.5);
    for (const w of words(s)) if (w.length > 4) add(w, s, 0.5);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const chosen: string[] = [];
  for (const [term] of ranked) {
    if (chosen.some((c) => c.includes(term) || term.includes(c))) continue;
    chosen.push(term);
    if (chosen.length >= 24) break;
  }
  const concepts = chosen.map((t) => {
    const s = firstSentence.get(t) ?? "";
    return { label: titleCase(t), description: s.length > 180 ? s.slice(0, 177) + "..." : s, sourceQuote: quote(s) };
  });
  const perMap = concepts.length > 12 ? Math.ceil(concepts.length / Math.ceil(concepts.length / 10)) : concepts.length;
  const maps: TaskOut<"extract">["maps"] = [];
  for (let i = 0; i < concepts.length; i += perMap) {
    const chunk = concepts.slice(i, i + perMap);
    if (chunk.length >= 2) maps.push({ title: `${chunk[0].label} & more`, concepts: chunk });
  }
  if (!maps.length) {
    maps.push({
      title: "Key ideas",
      concepts: [
        { label: "Main idea", description: sents[0] ?? "", sourceQuote: quote(sents[0] ?? "") },
        { label: "Details", description: sents[1] ?? "", sourceQuote: quote(sents[1] ?? "") },
      ],
    });
  }
  if (maps.length === 1) maps[0].title = input.title || "Key ideas";
  return { title: input.title || concepts[0]?.label || "My notes", subject: "General", maps: maps.slice(0, 8) };
}

function verb(type: string) {
  return LINK_TYPES.find((t) => t.id === type)?.verb ?? type;
}

function question(input: TaskIn<"question">): TaskOut<"question"> {
  const { source, target, type } = input.link;
  const v = verb(type);
  const q =
    type === "opposite_of" || type === "similar_to"
      ? `How is ${source.label} different from or alike to ${target.label}, and why does that matter?`
      : type === "is_part_of" || type === "is_a" || type === "example_of"
        ? `What makes ${source.label} ${v} ${target.label}? Explain in your own words.`
        : `Why does ${source.label} ${v} ${target.label}? Walk me through how it happens.`;
  return { question: q };
}

function grade(input: TaskIn<"grade">): TaskOut<"grade"> {
  const ans = input.answer.trim();
  const base = {
    excellent: false,
    misconception: null,
    sources: [] as string[],
    outsideNotes: false,
    reveal: null as TaskOut<"grade">["reveal"],
  };
  if (ans.split(/\s+/).length < 2 || /^(i\s*don'?t\s*know|idk|no idea|not sure|\?+)/i.test(ans)) {
    return { ...base, verdict: "low_effort", feedback: "Give it a real try, even a rough guess helps me help you.", followUp: input.question };
  }
  const reference =
    input.mode === "myth" && input.myth
      ? `${input.myth.correction}`
      : `${input.link?.explanation ?? ""} ${input.link?.source.description ?? ""} ${input.link?.target.description ?? ""}`;
  const ctx = input.link ? `${input.link.source.label} ${input.link.target.label}` : input.myth?.statement ?? "";
  const evidence = bestSentences(input.notes, `${ctx} ${reference}`, 2);
  const refText = `${reference} ${evidence.join(" ")}`;
  const score = overlap(ans, refText);
  const mentionsBoth = input.link
    ? overlap(ans, input.link.source.label) > 0 && overlap(ans, input.link.target.label) > 0
    : true;
  const sources = evidence.map(quote);
  if (score >= 0.34 || (score >= 0.2 && mentionsBoth && ans.length > 40)) {
    return {
      ...base,
      verdict: "correct",
      excellent: score >= 0.6 && ans.length > 60,
      feedback: "Yes! That's the key reason. This link is getting stronger.",
      followUp: "",
      sources,
    };
  }
  const verdict = score >= 0.15 ? "partial" : "incorrect";
  const hintSentence = evidence[0] ?? reference;
  const keyWords = words(hintSentence).filter((w) => !words(ctx).includes(w)).slice(0, 3);
  const misconception =
    input.recentWrong.length >= 2 && input.link && verdict === "incorrect"
      ? {
          title: `Mixing up ${input.link.source.label} and ${input.link.target.label}`,
          statement: `${input.link.source.label} and ${input.link.target.label} work the same way.`,
          correction: hintSentence || `They play different roles: ${input.link.source.label} ${verb(input.link.type)} ${input.link.target.label}.`,
        }
      : null;
  if (input.mustReveal) {
    return {
      ...base,
      verdict,
      feedback: "Good effort. Let's look at the answer together.",
      followUp: "",
      reveal: {
        answer: hintSentence || reference.trim() || "Check your notes for this link.",
        explanation: input.link
          ? `So ${input.link.source.label} ${verb(input.link.type)} ${input.link.target.label} because of this.`
          : input.myth?.correction ?? "",
        checkQuestion: "Now say it back in your own words: why does this link hold?",
      },
      misconception,
      sources,
    };
  }
  const followUp =
    input.attempt <= 1
      ? `Think about ${keyWords.length ? `"${keyWords.join('", "')}"` : "what your notes say about both ideas"}. How does that connect them?`
      : `Hint: your notes say "${quote(hintSentence)}". What does that tell you?`;
  return {
    ...base,
    verdict,
    feedback: verdict === "partial" ? "You're on the right track, but the key reason is missing." : "Not quite. Let's look at it another way.",
    followUp,
    misconception,
    sources,
  };
}

function chat(input: TaskIn<"chat">): TaskOut<"chat"> {
  const students = input.messages.filter((m) => m.role === "student");
  const first = students[0]?.text ?? "";
  const last = students[students.length - 1]?.text ?? "";
  const evidence = bestSentences(input.notes, first, 3);
  const sources = evidence.map(quote);
  const lowEffort = /^(i\s*don'?t\s*know|idk|no idea|not sure|just tell me|tell me|\?+)/i.test(last.trim()) || last.trim().length < 3;
  const isNewQuestion = students.length === 1;
  if (!evidence.length) {
    return {
      message: "I couldn't find that in your notes. What do you already know about it? Start with a guess.",
      kind: "question",
      countsAsAttempt: false,
      sources: [],
      outsideNotes: true,
      saveable: null,
    };
  }
  if (input.allowReveal) {
    return {
      message: `Here's what your notes say: "${evidence[0]}" Now, in your own words, why is that true?`,
      kind: "reveal",
      countsAsAttempt: !lowEffort && !isNewQuestion,
      sources,
      outsideNotes: false,
      saveable: null,
    };
  }
  if (!isNewQuestion && !lowEffort && overlap(last, evidence.join(" ")) >= 0.34) {
    const label = titleCase(words(evidence[0]).slice(0, 2).join(" ") || "New idea");
    return {
      message: "Exactly, you worked it out yourself! Want to save this to your map?",
      kind: "praise",
      countsAsAttempt: true,
      sources,
      outsideNotes: false,
      saveable: { label, description: evidence[0].slice(0, 200) },
    };
  }
  if (lowEffort) {
    return {
      message: "Let's get there together. What's one thing you already know that might be related? Any guess counts.",
      kind: "nudge",
      countsAsAttempt: false,
      sources: [],
      outsideNotes: false,
      saveable: null,
    };
  }
  const step = Math.min(input.realAttempts, 2);
  const keys = words(evidence[0]).filter((w) => !words(first).includes(w)).slice(0, 3);
  const msg =
    isNewQuestion
      ? `Good question. Before I answer: what do you think happens first? Look at the part of your notes about ${keys[0] ?? "this topic"}.`
      : step <= 1
        ? `Closer! What role does ${keys.length ? `"${keys.join('", "')}"` : "the key term"} play here?`
        : `Hint: your notes say "${quote(evidence[0])}". How does that answer your question?`;
  return {
    message: msg,
    kind: isNewQuestion ? "question" : "hint",
    countsAsAttempt: !isNewQuestion,
    sources: isNewQuestion ? [] : sources,
    outsideNotes: false,
    saveable: null,
  };
}

function summaryFeedback(input: TaskIn<"summaryFeedback">): TaskOut<"summaryFeedback"> {
  const covered: string[] = [];
  const missing: string[] = [];
  for (const c of input.concepts) (overlap(input.summary, c) > 0 ? covered : missing).push(c);
  const score = input.concepts.length ? Math.round((covered.length / input.concepts.length) * 100) : 50;
  return {
    score,
    covered,
    missing: missing.slice(0, 6),
    incorrect: [],
    feedback:
      score >= 70
        ? "Great recall! You captured most of the big ideas."
        : "Nice start. Focus on the missing ideas below, then compare with Lin's summary.",
  };
}

function summary(input: TaskIn<"summary">): TaskOut<"summary"> {
  const sents = sentences(input.notes);
  const ranked = sents
    .map((s, i) => ({ s, i, score: words(s).length }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 7)
    .sort((a, b) => a.i - b.i)
    .map((x) => `- ${x.s}`);
  return { summary: `${ranked.join("\n")}\nBig idea: ${sents[0] ?? input.title}` };
}

function suggest(input: TaskIn<"suggest">): TaskOut<"suggest"> {
  const links: TaskOut<"suggest">["links"] = [];
  const cs = input.concepts;
  for (let i = 0; i < cs.length && links.length < 8; i++) {
    for (let j = 0; j < cs.length && links.length < 8; j++) {
      if (i === j) continue;
      const a = cs[i], b = cs[j];
      if (overlap(a.description ?? "", b.label) > 0) links.push({ source: a.id, target: b.id, type: "requires" });
    }
  }
  return { links };
}

export async function runMock<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const fns: Record<Task, (i: never) => unknown> = {
    extract,
    question,
    grade,
    chat,
    summaryFeedback,
    summary,
    suggest,
    transcribe: () => {
      throw new Error("Reading handwriting needs the Gemini AI key. Ask the site owner to add GEMINI_API_KEY.");
    },
  };
  return fns[task](input as never) as TaskOut<T>;
}
