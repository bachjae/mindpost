// Offline fallback "AI" used when no GEMINI_API_KEY is set (local dev, tests, demo).
// Heuristic, deterministic, and grounded only in the notes.
import type { Task, TaskIn, TaskOut } from "./schemas";
import { LINK_TYPES, isPlural, whyQuestion, type LinkType, type QuestionDepth } from "../types";
import { glyphFor } from "../art/match";
import { inline, readNotes } from "./heuristics";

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
    .filter((s) => s.split(/\s+/).length >= 4 && !(s.split(/\s+/).length <= 8 && !/[.!?;:]$/.test(s))) // headings aren't evidence
    .map((s) => ({ s, score: overlap(s, query) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((x) => x.s);
}

function capFirst(s: string) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function asSentence(s: string) {
  const t = capFirst(s.trim());
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

function quote(s: string) {
  return s.split(/\s+/).slice(0, 20).join(" ");
}

function titleCase(s: string) {
  return s.replace(/(^|[\s-])(\w)/g, (_, pre: string, c: string) => pre + c.toUpperCase());
}

function extract(input: TaskIn<"extract">): TaskOut<"extract"> {
  // The demo study plan (no model, no facts): one map of the questions to fill in, with no made-up connections.
  if (/Demo mode: no AI model is connected/.test(input.notes)) {
    const topic = input.notes.match(/study plan for (.+?) instead of real facts/)?.[1] ?? input.title ?? "This topic";
    const items = [...input.notes.matchAll(/^- ([A-Z][\w ]{2,30}): (.+)$/gm)].map((m) => ({ label: m[1].trim(), description: m[2].trim(), sourceQuote: m[0].slice(2, 80) }));
    return { title: input.title || topic, subject: "General", maps: [{ title: topic, concepts: [{ label: topic, description: `What you're learning. Fill in each part from your textbook or class.`, sourceQuote: topic }, ...items].slice(0, 12), links: [] }] };
  }
  // Headings, definitions and subject-verb-object sentences first; plain word counts only when those find nothing.
  const read = readNotes(input.notes, input.title);
  if (read.maps.length) {
    if (read.maps.length === 1 && input.title) read.maps[0].title = input.title;
    const maps = read.maps.map((m) => ({
      title: m.title,
      concepts: m.concepts.map(({ label, description, sourceQuote }) => ({ label, description, sourceQuote })),
      links: m.links.map(({ from, to, type }) => ({ from, to, type })),
    }));
    return { title: input.title || read.title, subject: "General", maps };
  }
  return extractByWords(input);
}

function extractByWords(input: TaskIn<"extract">): TaskOut<"extract"> {
  const sents = sentences(input.notes);
  // Candidate concepts: "Term:" / "Term -" definitions, capitalized phrases, frequent words.
  const counts = new Map<string, number>();
  const firstSentence = new Map<string, string>();
  const defined = new Set<string>();
  const add = (term: string, s: string, weight = 1) => {
    const t = term.trim().replace(/[^\w\s'-]/g, "").replace(/\s+/g, " ");
    if (t.length < 3 || t.split(" ").length > 4 || STOP.has(t.toLowerCase())) return;
    const key = t.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + weight);
    // A definition ("Term: ...") beats the first sentence that merely mentions the term.
    if (!firstSentence.has(key) || (weight >= 3 && !defined.has(key))) {
      firstSentence.set(key, s);
      if (weight >= 3) defined.add(key);
    }
  };
  for (const s of sents) {
    const def = s.match(/^([A-Za-z][\w\s'-]{2,40}?)\s*(?::| - | – | is | are | means )/);
    if (def) add(def[1], s, 3);
    for (const m of s.matchAll(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,2})\b/g)) add(m[1], s, 1.5);
    for (const w of words(s)) if (w.length > 4) add(w, s, 0.5);
  }
  // Defined terms ("Term: ...") lead; a lone word only counts when the notes use it more than once
  // (a word said once, like "heats" or "turns", is rarely an idea worth a card).
  const ranked = [...counts.entries()]
    .filter(([term, n]) => defined.has(term) || n >= 1)
    .sort((a, b) => Number(defined.has(b[0])) - Number(defined.has(a[0])) || b[1] - a[1]);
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
    if (chunk.length >= 2) maps.push({ title: `${chunk[0].label} & more`, concepts: chunk, links: guessLinks(chunk, sents) });
  }
  if (!maps.length) {
    maps.push({
      title: "Key ideas",
      concepts: [
        { label: "Main idea", description: sents[0] ?? "", sourceQuote: quote(sents[0] ?? "") },
        { label: "Details", description: sents[1] ?? "", sourceQuote: quote(sents[1] ?? "") },
      ],
      links: [{ from: "Main idea", to: "Details", type: "leads_to" }],
    });
  }
  if (maps.length === 1) maps[0].title = input.title || "Key ideas";
  return { title: input.title || concepts[0]?.label || "My notes", subject: "General", maps: maps.slice(0, 8) };
}

/** Guess the relationship from the words in the sentence that mentions both concepts. */
function guessType(sentence: string): LinkType {
  const t = sentence.toLowerCase();
  if (/\b(opposite|unlike|whereas|in contrast)\b/.test(t)) return "opposite_of";
  if (/\b(example|such as|for instance)\b/.test(t)) return "example_of";
  if (/\b(type of|kind of|form of)\b/.test(t)) return "is_a";
  if (/\b(part of|inside|contain|made of|consists?)\b/.test(t)) return "is_part_of";
  if (/\b(decrease|decreases|decreasing|lowers?|reduces?)\b/.test(t)) return "decreases";
  if (/\b(increase|increases|increasing|raises?)\b/.test(t)) return "increases";
  if (/\b(need|needs|require|requires|depend|depends)\b/.test(t)) return "requires";
  if (/\b(produce|produces|release|releases|form|forms|make|makes|create|creates)\b/.test(t)) return "produces";
  if (/\b(cause|causes|heat|heats|drive|drives|turn|turns)\b/.test(t)) return "causes";
  if (/\b(used for|use|uses)\b/.test(t)) return "used_for";
  if (/\b(similar|like)\b/.test(t)) return "similar_to";
  return "leads_to";
}

/** Demo links: a concept links to another when its sentence in the notes mentions it. */
function guessLinks(concepts: { label: string; description: string }[], sents: string[]): TaskOut<"extract">["maps"][number]["links"] {
  const out: TaskOut<"extract">["maps"][number]["links"] = [];
  const has = (a: string, b: string) => out.some((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
  const mentions = (text: string, label: string) => overlap(text, label) >= 0.5;
  for (const a of concepts) {
    for (const b of concepts) {
      if (a === b || has(a.label, b.label)) continue;
      if (mentions(a.description, b.label)) out.push({ from: a.label, to: b.label, type: guessType(a.description) });
    }
  }
  // Concepts with no link yet: join them to a concept they share a sentence with.
  for (const a of concepts) {
    if (out.some((l) => l.from === a.label || l.to === a.label)) continue;
    const s = sents.find((x) => mentions(x, a.label) && concepts.some((b) => b !== a && mentions(x, b.label)));
    const b = s ? concepts.find((c) => c !== a && mentions(s, c.label)) : undefined;
    if (s && b && !has(a.label, b.label)) out.push({ from: a.label, to: b.label, type: guessType(s) });
  }
  return out.slice(0, Math.min(24, Math.ceil(concepts.length * 1.5)));
}

function verb(type: string) {
  return LINK_TYPES.find((t) => t.id === type)?.verb ?? type;
}

const CAUSAL = new Set<LinkType>(["causes", "leads_to", "produces", "requires"]);
const TREND = new Set<LinkType>(["increases", "decreases"]);

function question(input: TaskIn<"question">): TaskOut<"question"> {
  const { source, target, type } = input.link;
  // Names as the notes write them mid-sentence: "the Calvin cycle", "ribosomes", "ATP".
  const a = inline(source.label, input.notes);
  const b = inline(target.label, input.notes);
  const v = verb(type);
  const depth: QuestionDepth = input.depth ?? "explain";
  const related = input.related?.[0];
  const templates: Record<QuestionDepth, string[]> = {
    explain: [
      `${whyQuestion(a, type, b)} Walk me through it in your own words.`,
      `What's the mechanism behind "${a} ${v} ${b}"? Explain it step by step.`,
      `If you had to teach a friend why ${a} ${v} ${b}, what would you say?`,
    ],
    apply: TREND.has(type)
      ? [
          `Predict: two examples, one with a lot of ${a} and one with very little. Which has more ${b}, and why?`,
          `Your notes say more ${a} ${type === "increases" ? "means more" : "means less"} ${b}. Pick a real example and use that to explain it.`,
          `If ${a} went down instead of up, what would happen to ${b}? Explain the reason, not just the direction.`,
        ]
      : CAUSAL.has(type)
      ? [
          `Imagine there's suddenly much more ${a}. What happens to ${b}, and why?`,
          `Give a real-world example where ${a} ${v} ${b}. What's happening in it?`,
          `A classmate's experiment changes ${a}. Use this link to predict what happens to ${b}.`,
        ]
      : [
          `Give another example that fits the same pattern as "${a} ${v} ${b}". Why does it fit?`,
          `Someone says ${a} has nothing to do with ${b}. How would you use your notes to correct them?`,
          `Where would you see "${a} ${v} ${b}" outside your notes? Describe it.`,
        ],
    transfer: [
      TREND.has(type)
        ? `Is there a case where more ${a} would NOT ${type === "increases" ? "raise" : "lower"} ${b}? What else in your notes could change the result?`
        : CAUSAL.has(type)
          ? `What would happen to ${b} if ${a} stopped completely? Why?`
          : `What would be missing from ${b} without ${a}?`,
      related ? `How is "${a} ${v} ${b}" similar to or different from "${related}"?` : `Which matters more for ${b}: ${a}, or something else in your map? Defend your pick.`,
      `What's a common mistake people make about how ${a} relates to ${b}? Why is it wrong?`,
    ],
  };
  // Steps the notes write with arrows: ask about the order, not a cause.
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (type === "leads_to" && new RegExp(`${esc(source.label)}[^\\n]*?(?:→|->|=>)\\s*${esc(target.label)}`, "i").test(input.notes)) {
    templates.explain = [`In your notes, ${b} comes right after ${a}. Why does it go in that order?`, `What happens between ${a} and ${b}? Explain the step in your own words.`];
  }
  const seen = new Set((input.previous ?? []).map((q) => q.trim().toLowerCase()));
  const options = templates[depth];
  const fresh = options.find((q) => !seen.has(q.toLowerCase())) ?? options[(input.previous?.length ?? 0) % options.length];
  return { question: fresh };
}

function challenge(input: TaskIn<"challenge">): TaskOut<"challenge"> {
  const { source, target } = input.link;
  const both = sentences(input.notes).find((s) => overlap(s, source.label) >= 0.5 && overlap(s, target.label) >= 0.5);
  if (both) {
    return {
      verdict: "keep",
      feedback: `Good instinct to question it, but your notes do connect them: "${quote(both)}". Try explaining how.`,
      sources: [quote(both)],
      outsideNotes: false,
    };
  }
  return {
    verdict: "remove",
    feedback: `You're right, your notes never connect ${source.label} and ${target.label} directly. Nice catch, I'll remove that link.`,
    sources: [],
    outsideNotes: false,
  };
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
  const blank = ans.split(/\s+/).length < 2 || /^\(?(i\s*don'?t\s*know|idk|no idea|not sure|\?+)/i.test(ans);
  if (blank && !input.mustReveal) {
    return { ...base, verdict: "low_effort", feedback: "Give it a real try. A rough guess is fine.", followUp: input.question };
  }
  const reference =
    input.mode === "myth" && input.myth
      ? `${input.myth.correction}`
      : `${input.link?.explanation ?? ""} ${input.link?.source.description ?? ""} ${input.link?.target.description ?? ""}`;
  const ctx = input.link ? `${input.link.source.label} ${input.link.target.label}` : input.myth?.statement ?? "";
  const evidence = bestSentences(input.notes, `${ctx} ${reference}`, 3);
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
      feedback: "Yes, that is the key reason.",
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
      feedback: "Not there yet. Here is the answer.",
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

const NO_ASSESSMENT = { right: [] as string[], missing: "", wrong: "" };

// Words that carry no idea of their own in an answer ("uses", "makes"...).
const GENERIC = new Set("uses turn turns makes happens called contain contains enter enters build builds release releases mostly tiny own way thing things part parts kind type types".split(" "));

/**
 * The answer's key ideas: short phrases from the best evidence ("Calvin cycle", "carbon dioxide"),
 * leaving out words the question itself already uses, in note order.
 */
function keyIdeas(evidence: string[], goal: string): string[] {
  const asked = new Set(words(goal).map(stem));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of evidence) {
    const tokens = e.match(/[A-Za-z][A-Za-z0-9'-]+/g) ?? [];
    let run: string[] = [];
    const flush = () => {
      for (let i = 0; i < run.length; i += 2) {
        const phrase = run.slice(i, i + 2).join(" ");
        const key = words(phrase).map(stem).join(" ");
        if (!key || seen.has(key) || words(phrase).every((w) => asked.has(stem(w)))) continue;
        seen.add(key);
        out.push(phrase);
      }
      run = [];
    };
    for (const t of tokens) {
      const w = t.toLowerCase();
      if (STOP.has(w) || GENERIC.has(w) || w.length < 3 || asked.has(stem(w))) flush();
      else run.push(t);
    }
    flush();
  }
  return out.slice(0, 5);
}

/** Did the answer mention this idea? All of a phrase's words, loosely matched. */
function mentions(answer: string, idea: string): boolean {
  const said = new Set(words(answer).map(stem));
  return words(idea).every((w) => said.has(stem(w)));
}

/** "a", "a and b", "a, b and c". */
function listOf(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** A line from the notes with an idea blanked out, as a hint. */
function cloze(evidence: string[], idea: string): string {
  const line = evidence.find((e) => mentions(e, idea)) ?? evidence[0];
  const pattern = idea.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
  return quote(line).replace(new RegExp(`\\b${pattern}\\w*`, "i"), "___").replace(/[.!?]+$/, "");
}

/**
 * A direct answer from the notes' ideas and connections, for "what caused X", "what are the parts of X",
 * "what is X" and "what does X do". Null when the question isn't one of those.
 */
function answerFromMap(notes: string, q: string): { text: string; check: string } | null {
  const read = readNotes(notes);
  const links = read.maps.flatMap((m) => m.links);
  const concepts = read.maps.flatMap((m) => m.concepts);
  const asked = concepts.filter((c) => mentions(q, c.label)).sort((a, b) => b.label.length - a.label.length)[0];
  if (!asked) return null;
  const say = (l: string) => inline(l, notes);
  const into = (type: LinkType) => links.filter((l) => l.to === asked.label && l.type === type).map((l) => say(l.from));
  const out = (types: LinkType[]) => links.filter((l) => l.from === asked.label && types.includes(l.type));
  const name = capFirst(say(asked.label));
  if (/\b(caus|why|led to|lead to|reasons?|trigger)/i.test(q)) {
    const causes = [...into("causes"), ...into("leads_to")];
    if (causes.length)
      return { text: `Your notes give ${causes.length === 1 ? "one cause" : `${causes.length} causes`} of ${say(asked.label)}: ${listOf(causes)}.`, check: `Pick one: how did it lead to ${say(asked.label)}?` };
  }
  if (/\b(parts?|made of|made up|consist|components?|organelles|contain|include)/i.test(q)) {
    const parts = into("is_part_of");
    if (parts.length) return { text: `In your notes, ${say(asked.label)} ${isPlural(asked.label) ? "are" : "is"} made up of ${listOf(parts)}.`, check: "Pick one part: what does it do?" };
  }
  const meaning = () => {
    const d = asked.description.trim();
    return { text: /^[A-Z][a-z]/.test(d) && !d.toLowerCase().startsWith(asked.label.toLowerCase()) ? `${name}: ${d[0].toLowerCase()}${d.slice(1)}` : d, check: "Can you put that in your own words?" };
  };
  if (/\bwhat (is|are)\b|\bdefine|\bmean/i.test(q) && asked.defined) return meaning();
  if (/\bwhat (does|do|did)\b.*\b(do|produce|make|need|lead to|cause|affect)\b|\bwhat happens\b|\beffects? of\b/i.test(q)) {
    const effects = out(["produces", "causes", "leads_to", "requires", "increases", "decreases"]);
    // "The Calvin cycle needs ATP", "Ribosomes produce proteins": the verb agrees with the idea.
    const VERBS: Partial<Record<LinkType, [string, string]>> = {
      produces: ["produces", "produce"],
      causes: ["causes", "cause"],
      leads_to: ["leads to", "lead to"],
      requires: ["needs", "need"],
      increases: ["raises", "raise"],
      decreases: ["lowers", "lower"],
    };
    if (effects.length)
      return {
        text: effects.slice(0, 3).map((l) => `${capFirst(say(l.from))} ${VERBS[l.type]![isPlural(l.from) ? 1 : 0]} ${say(l.to)}.`).join(" "),
        check: "Can you say how, in your own words?",
      };
  }
  return null;
}

function chat(input: TaskIn<"chat">): TaskOut<"chat"> {
  const students = input.messages.filter((m) => m.role === "student");
  const tutor = input.messages.filter((m) => m.role === "lin").map((m) => m.text.toLowerCase());
  const last = students[students.length - 1]?.text ?? "";
  const guide = input.mode === "guide";
  // Guide mode carries the question being worked on (the app sends it; older callers fall back to the first message).
  // It's a new question when the goal is the message just sent.
  const norm = (t: string) => t.trim().toLowerCase();
  const goal = guide ? input.goal || (students.length > 1 ? (students[0]?.text ?? last) : last) : (students[0]?.text ?? "");
  const isNewQuestion = guide ? norm(goal) === norm(last) : students.length === 1;
  const evidence = bestSentences(input.notes, goal, 3);
  const sources = evidence.map(quote);
  const lowEffort = /^(i\s*don'?t\s*know|idk|dunno|no idea|not sure|just tell me|tell me|\?+)/i.test(last.trim()) || last.trim().length < 3;
  if (!evidence.length) {
    return {
      assessment: NO_ASSESSMENT,
      message: "That isn't covered in your notes, so I can't work through it from them. Try asking about one of the ideas in this notebook.",
      kind: "question",
      countsAsAttempt: false,
      sources: [],
      outsideNotes: true,
      saveable: null,
    };
  }
  const saveable = { label: titleCase(words(evidence[0]).slice(0, 2).join(" ") || "New idea"), description: evidence[0].slice(0, 200) };

  // Explain mode: answer, or say what landed in an explanation and what to add.
  if (!guide) {
    const direct = isNewQuestion ? answerFromMap(input.notes, last) : null;
    if (direct) return { assessment: NO_ASSESSMENT, message: `${direct.text} ${direct.check}`, kind: "reveal", countsAsAttempt: false, sources, outsideNotes: false, saveable: null };
    if (isNewQuestion || lowEffort) {
      return { assessment: NO_ASSESSMENT, message: `${evidence.slice(0, 2).join(" ")} Can you say why that is, in your own words?`, kind: "reveal", countsAsAttempt: false, sources, outsideNotes: false, saveable: null };
    }
    const hit = overlap(last, evidence.join(" "));
    const gap = evidence.find((e) => overlap(last, e) < 0.34) ?? evidence[0];
    return {
      assessment: { right: hit >= 0.34 ? [quote(last)] : [], missing: hit >= 0.34 ? "" : quote(gap), wrong: "" },
      message: hit >= 0.34 ? `That's right. To round it out: ${gap}` : `Not quite. Your notes put it this way: ${evidence[0]}`,
      kind: hit >= 0.34 ? "praise" : "hint",
      countsAsAttempt: true,
      sources,
      outsideNotes: false,
      saveable: hit >= 0.34 ? saveable : null,
    };
  }

  // Guide mode: read the answer against the key ideas, credit what's right, and ask about the next missing one.
  const keys = keyIdeas(evidence, goal);
  const answer = isNewQuestion ? "" : last;
  const right = keys.filter((k) => mentions(answer, k));
  const missingAll = keys.filter((k) => !mentions(answer, k));
  // A true statement from elsewhere in the notes still counts as right, even if it isn't the step asked about.
  const elsewhere = answer && !lowEffort ? bestSentences(input.notes, answer, 1).find((sn) => overlap(answer, sn) >= 0.5 && !evidence.includes(sn)) : undefined;
  // Don't ask about the same idea twice in a row: move on to the next one, or to a hint.
  const askedAbout = (k: string) => tutor.slice(-1).some((t) => t.includes(k.toLowerCase()));
  const missing = missingAll.find((k) => !askedAbout(k)) ?? missingAll[0] ?? "";
  const reached = !isNewQuestion && !lowEffort && keys.length > 0 && right.length / keys.length >= 0.6;
  const assessment = { right, missing: reached ? "" : missing, wrong: "" };
  const credit = right.length
    ? `Yes, ${listOf(right.slice(0, 3))} ${right.length === 1 ? "is" : "are"} part of it. `
    : elsewhere
      ? `That's true: ${elsewhere.replace(/[.!]$/, "")}. But it isn't the step that answers this yet. `
      : "";
  if (elsewhere && !right.length) assessment.right.push(quote(answer));

  if (reached) {
    return { assessment, message: `${credit}You've got it. Put together: ${evidence[0]}`, kind: "praise", countsAsAttempt: true, sources, outsideNotes: false, saveable };
  }
  if (input.allowReveal && !isNewQuestion) {
    return {
      assessment,
      message: `${credit}Here's the full picture: ${evidence.slice(0, 2).join(" ")} Can you say it back in your own words?`,
      kind: "reveal",
      countsAsAttempt: !lowEffort,
      sources,
      outsideNotes: false,
      saveable: null,
    };
  }
  if (isNewQuestion) {
    return {
      assessment: NO_ASSESSMENT,
      message: "Let's work it out step by step. What do you already know about this? Any part of it, even a rough guess, is a good start.",
      kind: "question",
      countsAsAttempt: false,
      sources: [],
      outsideNotes: false,
      saveable: null,
    };
  }
  if (lowEffort) {
    return {
      assessment,
      message: missing ? `Let's make it smaller. Here's a line from your notes: "${cloze(evidence, missing)}". What fills the gap?` : "Let's make it smaller. What is one thing your notes say about this?",
      kind: "hint",
      countsAsAttempt: false,
      sources,
      outsideNotes: false,
      saveable: null,
    };
  }
  // A real attempt: first a question aimed at the gap, then a fill-the-gap hint.
  const message =
    input.realAttempts < 1 || !missing
      ? `${credit || "Not quite yet. "}What part does ${missing || keys[0] || "the key idea"} play here?`
      : `${credit || "Not quite yet. "}Hint, from your notes: "${cloze(evidence, missing)}". What fills the gap, and how does it answer your question?`;
  return { assessment, message, kind: input.realAttempts < 1 ? "question" : "hint", countsAsAttempt: true, sources, outsideNotes: false, saveable: null };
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
        : "A start. Work on the missing ideas below, then compare with the key points.",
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
      if (overlap(a.description ?? "", b.label) > 0) links.push({ source: a.id, target: b.id, type: guessType(a.description ?? "") });
    }
  }
  return { links };
}

/** Demo diagram: pick a template from words in the notes, then fill it with the concepts. */
function diagram(input: TaskIn<"diagram">): TaskOut<"diagram"> {
  const notesLower = input.notes.toLowerCase();
  const pos = (label: string) => {
    const i = notesLower.indexOf(label.toLowerCase());
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const focus = (input.focus ?? "").trim();
  const parsed = input.links
    .map((st) => {
      for (const t of LINK_TYPES) {
        const at = st.indexOf(` ${t.verb} `);
        if (at > 0) return { from: st.slice(0, at).trim(), to: st.slice(at + t.verb.length + 2).trim(), label: t.verb, why: bestSentences(input.notes, st, 1)[0] ?? "" };
      }
      return null;
    })
    .filter((x): x is { from: string; to: string; label: string; why: string } => !!x);

  let concepts = [...input.concepts];
  let edges = parsed;
  if (focus) {
    const f = parsed.find((e) => focus.startsWith(e.from) && focus.endsWith(e.to)) ?? parsed[0];
    const near = f ? parsed.filter((e) => [e.from, e.to].some((x) => x === f.from || x === f.to)).slice(0, 4) : [];
    edges = f ? [f, ...near.filter((e) => e !== f)] : [];
    const names = new Set(edges.flatMap((e) => [e.from, e.to]));
    concepts = input.concepts.filter((c) => names.has(c.label));
    if (concepts.length < 2) concepts = input.concepts.slice(0, 2);
  }
  // At most 8 ideas: the most connected ones, in the notes' order.
  if (concepts.length > 8) {
    const degree = (l: string) => edges.filter((e) => e.from === l || e.to === l).length;
    // Ideas joined to the busiest one (the thing the topic is about) come first.
    const hub = [...concepts].sort((a, b) => degree(b.label) - degree(a.label))[0]?.label;
    const score = (l: string) => degree(l) + (l === hub || edges.some((e) => (e.from === l && e.to === hub) || (e.to === l && e.from === hub)) ? 2 : 0);
    const keep = new Set([...concepts].sort((a, b) => score(b.label) - score(a.label)).slice(0, 8));
    concepts = concepts.filter((c) => keep.has(c));
  }
  // Prefer the sentence that defines the term ("Equity: ..." / "Equity is ...").
  const definition = (label: string) => sentences(input.notes).find((x) => x.toLowerCase().startsWith(label.toLowerCase()) && /^[^:]{0,40}(:| is | are )/i.test(x));
  const detail = (c: { label: string; description?: string }) => c.description || definition(c.label) || bestSentences(input.notes, c.label, 1)[0] || c.label;
  const item = (c: { label: string; description?: string }) => ({
    label: c.label,
    detail: detail(c),
    icon: "",
    parent: "",
    side: "both" as "left" | "right" | "both",
    when: "",
    value: "",
    row: 0,
    col: 0,
  });
  const blank = { sides: { left: "", right: "" }, relation: "", axes: { x: "", y: "" }, trends: [] as TaskOut<"diagram">["trends"], curves: [] as TaskOut<"diagram">["curves"] };
  const auto = (k: TaskOut<"diagram">["kind"]) => !focus && (!input.prefer || input.prefer === "auto" || input.prefer === k);

  // Graph: supply and demand, or "as X increases, Y decreases".
  if (auto("graph")) {
    const why = (q: string) => bestSentences(input.notes, q, 1)[0] ?? "";
    if (/\bsupply\b/.test(notesLower) && /\bdemand\b/.test(notesLower) && /price|curve|equilibrium|quantity/.test(notesLower)) {
      const eqm = input.concepts.find((c) => /equilibrium/i.test(c.label));
      return {
        ...blank,
        kind: "graph",
        title: input.title,
        caption: "Where the two lines cross, the amount people want to buy equals the amount sellers offer.",
        axes: { x: "Quantity", y: "Price" },
        curves: [
          { name: "Demand", shape: "falling", why: why("demand price falls") || "At a lower price people want to buy more." },
          { name: "Supply", shape: "rising", why: why("supply price rises") || "At a higher price sellers offer more." },
        ],
        items: [{ ...item(eqm ?? { label: "Equilibrium", description: why("equilibrium") || "The price where supply equals demand." }), parent: "", col: 10 }, ...concepts.filter((c) => c !== eqm).slice(0, 5).map(item)],
        edges: [],
      };
    }
    for (const sn of sentences(input.notes)) {
      const m = sn.match(/^as (?:the )?([a-z][a-z ]{2,30}?) (increases|rises|goes up|grows),? (?:the )?([a-z][a-z ]{2,30}?) (increases|rises|goes up|grows|decreases|falls|drops|goes down)/i);
      if (!m) continue;
      const up = /increases|rises|up|grows/i.test(m[4]);
      return {
        ...blank,
        kind: "graph",
        title: input.title,
        caption: sn,
        axes: { x: titleCase(m[1].trim()), y: titleCase(m[3].trim()) },
        curves: [{ name: titleCase(m[3].trim()), shape: up ? "rising" : "falling", why: sn }],
        items: concepts.map(item).slice(0, 6),
        edges: [],
      };
    }
  }

  // Formula: "F = m × a" with the symbols explained ("F is the force").
  if (auto("formula")) {
    const f = input.notes.match(/(?:^|[\s:(])([A-Za-z]{1,3}\s*=\s*[A-Za-z0-9 ×*·/^()+-]*[×*·/^][A-Za-z0-9 ×*·/^()+-]*[A-Za-z0-9)])/m);
    if (f) {
      const symbols = [...new Set(f[1].match(/[A-Za-z]+/g) ?? [])];
      const terms = symbols
        .map((sym) => {
          const m = input.notes.match(new RegExp(`\\b${sym}\\s+(?:is|=|stands for|means)\\s+(?:the\\s+)?([a-z][a-z ]{2,40}?)(?=[,.;\\n(]|\\s+(?:in|and|measured)\\b|$)`, "m"));
          return m ? { sym, name: titleCase(m[1].trim()) } : null;
        })
        .filter((x): x is { sym: string; name: string } => !!x);
      if (terms.length >= 2) {
        return {
          ...blank,
          kind: "formula",
          title: input.title,
          caption: `Each symbol stands for one quantity. Tap a symbol to see what it means.`,
          relation: f[1].trim(),
          items: terms.map((t) => ({ ...item({ label: t.name, description: bestSentences(input.notes, `${t.sym} ${t.name}`, 1)[0] }), value: t.sym })),
          edges: [],
        };
      }
    }
  }

  // Trends: "<quantity> increases/decreases across a period ... and increases/decreases down a group".
  if (!focus && (!input.prefer || input.prefer === "auto" || input.prefer === "trend") && /\bacross\b.*\b(period|row)\b|\bdown\b.*\b(group|column)\b/.test(notesLower)) {
    const trends: TaskOut<"diagram">["trends"] = [];
    for (const s of sentences(input.notes)) {
      const m = s.match(/^(?:the\s+)?([A-Za-z][\w\s-]{2,40}?)\s+(?=(?:increases|decreases)\b)/i);
      if (!m) continue;
      let across: "increases" | "decreases" | "none" = "none";
      let down: "increases" | "decreases" | "none" = "none";
      // Each "increases/decreases" is followed by the direction it applies to.
      for (const v of s.slice(m[0].length).matchAll(/\b(increases|decreases)\b(.*?)(?=\b(?:increases|decreases)\b|$)/gi)) {
        const change = v[1].toLowerCase() as "increases" | "decreases";
        const ctx = v[2].toLowerCase();
        if (/across|period|left to right|\brow/.test(ctx)) across = change;
        else if (/down|group|column|top to bottom/.test(ctx)) down = change;
      }
      if (across === "none" && down === "none") continue;
      const why = sentences(input.notes).find((x) => /because|since|due to|pull|shield/i.test(x) && overlap(x, m[1]) > 0) ?? "";
      trends.push({ quantity: titleCase(m[1].trim()), across, down, why });
      if (trends.length >= 6) break;
    }
    if (trends.length) {
      return {
        ...blank,
        kind: "trend",
        title: input.title,
        caption: `Each quantity changes in a pattern as you move across and down. Tap a trend to see its direction.`,
        items: concepts.map(item).slice(0, 8),
        edges: [],
        axes: { x: "Across a period →", y: "Down a group ↓" },
        trends,
      };
    }
  }

  // Balance: "Assets = Liabilities + Equity".
  const eq = !focus && (!input.prefer || input.prefer === "auto" || input.prefer === "balance") && input.notes.match(/([A-Za-z][\w ]{1,30}?)\s*=\s*([A-Za-z][\w ]{1,30}?(?:\s*\+\s*[A-Za-z][\w ]{1,30}?)+)\s*(?:[.\n]|$)/);
  if (eq) {
    const left = [eq[1].trim()];
    const right = eq[2].split("+").map((x) => x.trim());
    const all = [...left.map((l) => ({ l, side: "left" as const })), ...right.map((l) => ({ l, side: "right" as const }))];
    return {
      ...blank,
      kind: "balance",
      title: `${left.join(" + ")} = ${right.join(" + ")}`,
      caption: "Both sides must always stay equal: every change on one side is matched by a change on the other.",
      items: all.map(({ l, side }) => {
        const c = input.concepts.find((x) => x.label.toLowerCase() === l.toLowerCase());
        return { ...item(c ?? { label: titleCase(l) }), side };
      }),
      edges: [],
      relation: "=",
    };
  }

  const prefer = input.prefer && input.prefer !== "auto" ? input.prefer : null;
  if (prefer === "hierarchy" || prefer === "compare") {
    const items = concepts.map(item);
    if (prefer === "hierarchy") {
      // The most-connected idea is the root; the rest hang off whatever they link to.
      const degree = (l: string) => edges.filter((e) => e.from === l || e.to === l).length;
      const root = [...items].sort((a, b) => degree(b.label) - degree(a.label))[0];
      for (const it of items) {
        if (it === root) continue;
        const e = edges.find((x) => x.from === it.label || x.to === it.label);
        const other = e ? (e.from === it.label ? e.to : e.from) : root.label;
        it.parent = items.some((x) => x.label === other) ? other : root.label;
      }
      return { ...blank, kind: "hierarchy", title: input.title, caption: `How the ideas in ${input.title} nest under ${root.label}.`, items, edges: [] };
    }
    const [a, b] = items;
    items.forEach((it, i) => (it.side = i === 0 ? "left" : i === 1 ? "right" : i % 3 === 2 ? "both" : i % 2 ? "right" : "left"));
    return { ...blank, kind: "compare", title: input.title, caption: `${a.label} and ${b?.label ?? "the rest"}, side by side.`, items, edges: [], sides: { left: a.label, right: b?.label ?? "Others" } };
  }
  // The connections' shape picks the picture: parts of one thing, a chain of steps, a loop, causes of one thing.
  const shown = new Set(concepts.map((c) => c.label));
  const inView = edges.filter((e) => shown.has(e.from) && shown.has(e.to));
  const partEdges = inView.filter((e) => e.label === "is part of" || e.label === "is a type of");
  const whole = partEdges.length ? [...new Set(partEdges.map((e) => e.to))].sort((a, b) => partEdges.filter((e) => e.to === b).length - partEdges.filter((e) => e.to === a).length)[0] : "";
  if (!focus && !prefer && whole && partEdges.filter((e) => e.to === whole).length >= 3 && partEdges.length >= inView.length / 2) {
    const items = concepts.map(item);
    for (const it of items) {
      if (it.label === whole) continue;
      const up = partEdges.find((e) => e.from === it.label);
      it.parent = up?.to ?? whole;
    }
    const top = items.find((i) => i.label === whole);
    if (top) top.parent = "";
    return { ...blank, kind: "hierarchy", title: input.title, caption: `The parts of ${inline(whole, input.notes)}, and what each one does.`, items: items.filter((i) => i.label === whole || i.parent), edges: [] };
  }
  const steps = inView.filter((e) => e.label === "leads to");
  // The longest run of "leads to" arrows, from any starting idea.
  let chain: string[] = [];
  if (steps.length >= 3) {
    for (const start of new Set(steps.map((e) => e.from))) {
      const run = [start];
      for (let next = steps.find((e) => e.from === run[run.length - 1]); next && !run.includes(next.to); next = steps.find((e) => e.from === run[run.length - 1])) run.push(next.to);
      if (run.length > chain.length) chain = run;
    }
  }
  const loop = /\bcycle\b|\brepeats?\b|\bloop\b/i.test(`${input.title} ${input.notes.slice(0, 200)}`);
  if (!focus && !prefer && chain.length >= 4) {
    const items = chain.map((l) => item(concepts.find((c) => c.label === l) ?? { label: l }));
    return {
      ...blank,
      kind: loop ? "cycle" : "process",
      title: input.title,
      caption: loop ? `Follow the loop: ${chain.join(" → ")}, and round again.` : `Step by step: ${chain.join(" → ")}.`,
      items,
      edges: [],
    };
  }
  const kind: TaskOut<"diagram">["kind"] = prefer
    ? prefer
    : focus
    ? "cause_effect"
    : edges.length
      ? "cause_effect" // real connections beat a guess from keywords
      : /\bcycle\b|\brepeats?\b|\bloop\b/.test(notesLower)
        ? "cycle"
        : /\b(1[0-9]{3}|20[0-9]{2})\b|\bcentury\b/.test(notesLower)
          ? "timeline"
          : "process";
  const ordered = kind === "cycle" || kind === "process" || kind === "timeline" ? [...concepts].sort((a, b) => pos(a.label) - pos(b.label)) : concepts;
  const items = ordered.map(item);
  if (kind === "timeline") {
    for (const it of items) it.when = (it.detail.match(/\b(1[0-9]{3}|20[0-9]{2})\b/) ?? [""])[0] || "Then";
  }
  const names = new Set(items.map((i) => i.label));
  // "What led to World War I": one idea that most arrows point at.
  const sinks = inView.map((e) => e.to);
  const sink = sinks.sort((a, b) => sinks.filter((x) => x === b).length - sinks.filter((x) => x === a).length)[0];
  const firstSentence =
    sink && sinks.filter((x) => x === sink).length >= 3
      ? `What leads to ${sink}: follow the arrows in.`
      : capFirst((sentences(input.notes).find((x) => x.split(/\s+/).length >= 5) ?? input.title).replace(/^[^:]{1,60}:\s*/, (m) => (m.split(/\s+/).length <= 6 ? "" : m)));
  return {
    ...blank,
    kind,
    title: focus || input.title,
    caption: focus ? `${focus}. Follow the arrows to see how one idea leads to the next.` : firstSentence,
    items,
    edges: kind === "cause_effect" ? edges.filter((e) => names.has(e.from) && names.has(e.to)) : [],
  };
}

/** Demo sketch: the ideas as drawings set out left to right, with an arrow for each connection. */
function sketch(input: TaskIn<"sketch">): TaskOut<"sketch"> {
  const ideas = input.concepts.slice(0, 8);
  const n = ideas.length;
  const cols = n <= 4 ? n : Math.ceil(n / 2);
  const at = (i: number) => {
    const row = n <= 4 ? 0 : Math.floor(i / cols);
    const inRow = n <= 4 ? n : row === 0 ? cols : n - cols;
    const k = n <= 4 ? i : i - row * cols;
    return { x: 12 + (inRow > 1 ? (76 / (inRow - 1)) * k : 38), y: n <= 4 ? 45 : row === 0 ? 28 : 70 };
  };
  const shapes: TaskOut<"sketch">["shapes"] = [];
  const blankShape = { w: 12, h: 12, x2: 0, y2: 0, color: "blue" as const, text: "", about: "" };
  for (const st of input.links.slice(0, 10)) {
    for (const t of LINK_TYPES) {
      const cut = st.indexOf(` ${t.verb} `);
      if (cut <= 0) continue;
      const a = ideas.findIndex((c) => c.label === st.slice(0, cut).trim());
      const b = ideas.findIndex((c) => c.label === st.slice(cut + t.verb.length + 2).trim());
      if (a < 0 || b < 0 || a === b) break;
      const p = at(a);
      const q = at(b);
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const pad = 10;
      shapes.push({ ...blankShape, kind: "arrow", x: p.x + ((q.x - p.x) / d) * pad, y: p.y + ((q.y - p.y) / d) * pad, x2: q.x - ((q.x - p.x) / d) * pad, y2: q.y - ((q.y - p.y) / d) * pad, color: "orange", text: t.verb, about: bestSentences(input.notes, st, 1)[0] ?? `${st}.` });
      break;
    }
  }
  ideas.forEach((c, i) => {
    const p = at(i);
    const about = c.description || bestSentences(input.notes, c.label, 1)[0] || "";
    const known = glyphFor(c.label, about);
    shapes.push(known ? { ...blankShape, kind: "picture", ...p, w: 15, text: c.label, about } : { ...blankShape, kind: "circle", ...p, w: 15, h: 15, color: (["blue", "green", "yellow", "purple", "orange"] as const)[i % 5], text: c.label, about });
    if (known) shapes.push({ ...blankShape, kind: "label", x: p.x, y: p.y + 12.5, text: c.label });
  });
  const outdoors = /sun|rain|cloud|river|ocean|plant|tree|soil|mountain|weather/i.test(ideas.map((c) => c.label).join(" "));
  return { title: input.title, caption: sentences(input.notes).find((x) => x.split(/\s+/).length >= 5) ?? input.title, background: outdoors ? "sky" : "paper", shapes };
}

/** Demo walkthrough: one sentence from the notes (or the concept descriptions) per link. */
function walkthrough(input: TaskIn<"walkthrough">): TaskOut<"walkthrough"> {
  const steps = input.links.map((l) => {
    const evidence = bestSentences(input.notes, l.statement, 1)[0];
    return { id: l.id, say: evidence ? `${l.statement}. Your notes put it this way: "${quote(evidence)}"` : `${l.statement}.` };
  });
  return {
    intro: `Let's walk through ${input.title} one connection at a time.`,
    steps,
    outro: "That is the whole picture. Next, try explaining it back without looking.",
  };
}

/** "Militarism causes World War I" -> ["Militarism", "World War I"]. */
function splitStatement(st: string): [string, string] | null {
  for (const t of LINK_TYPES) {
    const at = st.indexOf(` ${t.verb} `);
    if (at > 0) return [st.slice(0, at).trim(), st.slice(at + t.verb.length + 2).trim()];
  }
  return null;
}

/** Demo "explain it back": which ideas did the explanation touch, and what do the notes say about the rest. */
function explain(input: TaskIn<"explain">): TaskOut<"explain"> {
  const covered: string[] = [];
  const missing: TaskOut<"explain">["missing"] = [];
  for (const c of input.concepts) {
    if (overlap(input.explanation, c.label) > 0) covered.push(c.label);
    else missing.push({ idea: c.label, fix: c.description || bestSentences(input.notes, c.label, 1)[0] || c.label });
  }
  for (const st of input.links) {
    // Covered when both ideas are named ("militarism … led to the war"), or most of the statement's words are there.
    const ends = splitStatement(st);
    if (ends && overlap(input.explanation, ends[0]) > 0 && overlap(input.explanation, ends[1]) > 0) continue;
    if (overlap(input.explanation, st) >= 0.6) continue;
    if (missing.length >= 6) break;
    if (!missing.some((m) => st.includes(m.idea))) missing.push({ idea: st, fix: bestSentences(input.notes, st, 1)[0] ?? `${st}.` });
  }
  const total = input.concepts.length || 1;
  const depth = Math.min(1, words(input.explanation).length / (total * 6));
  const score = Math.round(((covered.length / total) * 0.7 + depth * 0.3) * 100);
  const top = missing[0];
  return {
    score,
    covered,
    missing: missing.slice(0, 6),
    incorrect: [],
    feedback: !top ? "You covered every idea in this topic. Next time, add the reasons that connect them." : `You have ${covered.length} of ${total} ideas. Start with ${top.idea}: it is the biggest gap.`,
    followUp: top ? `Where does ${top.idea} fit in? Explain it in a sentence or two.` : "",
  };
}

/** Demo exam: multiple choice from concept definitions, written questions from the links. */
function exam(input: TaskIn<"exam">): TaskOut<"exam"> {
  const all = input.topics.flatMap((t) => t.concepts.map((c) => ({ ...c, topic: t.title })));
  // One question per description, and never one whose description names another option (that gives it away).
  const seenDesc = new Set<string>();
  const described = all.filter((c) => {
    const d = (c.description ?? "").trim().toLowerCase();
    if (d.length <= 12 || seenDesc.has(d)) return false;
    seenDesc.add(d);
    return !all.some((o) => o.label !== c.label && o.label.length > 3 && d.includes(o.label.toLowerCase()));
  });
  const mask = (text: string, label: string) => text.replace(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "_____");
  const choice: TaskOut<"exam">["questions"] = described.map((c, i) => {
    const wrong = all.filter((o) => o.label !== c.label).sort((a, b) => ((a.label.length * 7 + i * 3) % 11) - ((b.label.length * 7 + i * 3) % 11)).slice(0, 3).map((o) => o.label);
    while (wrong.length < 3) wrong.push(["None of these", "It is not in the notes", "All ideas equally"][wrong.length]);
    const at = i % 4;
    const options = [...wrong];
    options.splice(at, 0, c.label);
    return { type: "choice", topic: c.topic, prompt: `Which idea fits this description? "${mask(c.description!, c.label)}"`, options, answer: at, model: `${c.label}: ${c.description}` };
  });
  const short: TaskOut<"exam">["questions"] = input.topics.flatMap((t) =>
    t.links.map((st) => {
      let q = `Explain in your own words: ${st}.`;
      for (const lt of LINK_TYPES) {
        const at = st.indexOf(` ${lt.verb} `);
        if (at > 0) {
          q = whyQuestion(st.slice(0, at).trim(), lt.id, st.slice(at + lt.verb.length + 2).trim());
          break;
        }
      }
      return { type: "short" as const, topic: t.title, prompt: q, options: [], answer: 0, model: bestSentences(input.notes, st, 1)[0] ?? `${st}.` };
    }),
  );
  // Two choice questions for every written one, interleaved, weak ideas first.
  const weak = (q: { prompt: string; model: string }) => (input.weak ?? []).some((w) => overlap(`${q.prompt} ${q.model}`, w) > 0.5);
  const byWeak = <T extends { prompt: string; model: string }>(xs: T[]) => [...xs.filter(weak), ...xs.filter((x) => !weak(x))];
  const c = byWeak(choice);
  const sh = byWeak(short);
  const questions: TaskOut<"exam">["questions"] = [];
  while (questions.length < input.count && (c.length || sh.length)) {
    const wantShort = questions.length % 3 === 2;
    const next = wantShort ? (sh.shift() ?? c.shift()) : (c.shift() ?? sh.shift());
    if (next) questions.push(next);
  }
  if (!questions.length) questions.push({ type: "short", topic: input.topics[0].title, prompt: `Summarise ${input.title} in two sentences.`, options: [], answer: 0, model: sentences(input.notes)[0] ?? input.title });
  return { questions };
}

function mark(input: TaskIn<"mark">): TaskOut<"mark"> {
  return {
    results: input.items.map((it) => {
      const a = it.answer.trim();
      if (a.split(/\s+/).length < 2) return { score: 0, feedback: "No real answer given." };
      const s = overlap(a, `${it.model} ${bestSentences(input.notes, `${it.prompt} ${it.model}`, 3).join(" ")}`);
      return s >= 0.34 ? { score: 1, feedback: "The key reasoning is there." } : s >= 0.15 ? { score: 0.5, feedback: "Partly right, but the key reason is missing." } : { score: 0, feedback: "This doesn't match what your notes say." };
    }),
  };
}

/** The thing a question is about: "How do vaccines work?" -> "vaccines", "What is inflation" -> "inflation". */
function topicName(raw: string): string {
  const m = raw.match(/^(?:how|why|what|when|where|who|which)\s+(?:do|does|did|is|are|was|were|can|could|should|would)\s+(.+?)(?:\s+(?:work|works|happen|happens|mean|means|matter|matters|form|forms|start|started|begin|began|end|ended|do|cause|affect|fall|rise|change|grow|evolve|collapse|win|lose|die))?$/i);
  const t = (m?.[1] ?? raw).replace(/^(the|a|an)\s+/i, "");
  return t.length > 60 ? t.slice(0, 60).replace(/\s+\S*$/, "") : t;
}

/**
 * Demo mode has no model, so it can't know facts about a topic. It writes a clearly labeled study
 * scaffold (key questions to answer) so the rest of the flow still works offline.
 */
function generate(input: TaskIn<"generate">): TaskOut<"generate"> {
  const raw = input.topic.trim().replace(/\s+/g, " ").replace(/[?.!]+$/, "");
  const topic = topicName(raw);
  const name = titleCase(topic);
  const notes = [
    `## About these notes`,
    `Demo mode: no AI model is connected, so this is a study plan for ${topic} instead of real facts. Fill it in from your textbook or class.`,
    ...(/^(how|why|what|when|where|who|which|is|are|do|does|can|should)\b/i.test(raw) ? [`Question to answer: ${raw}?`] : []),
    `## Big picture`,
    `- Definition: what ${topic} means, in one sentence.`,
    `- Purpose: why ${topic} matters and what it is used for.`,
    `- History: where the idea of ${topic} came from.`,
    `## How it works`,
    `- Key parts: the main pieces that make up ${topic}.`,
    `- Process: the steps, in order. Each step leads to the next.`,
    `- Causes: what makes ${topic} happen. Causes lead to effects.`,
    `- Effects: what ${topic} changes or produces.`,
    `## Check yourself`,
    `- Examples: two real examples of ${topic}.`,
    `- Misconceptions: one thing people often get wrong about ${topic}.`,
  ].join("\n");
  return { title: name.slice(0, 60), subject: "General", notes };
}

/** Demo flashcards: "Term: definition" lines become cards; the demo study plan gets its own question cards. */
function flashcards(input: TaskIn<"flashcards">): TaskOut<"flashcards"> {
  const count = input.count ?? 12;
  const avoid = new Set((input.avoid ?? []).map((a) => a.trim().toLowerCase()));
  const cards: TaskOut<"flashcards">["flashcards"] = [];
  const add = (front: string, back: string) => {
    if (cards.length >= count || avoid.has(front.toLowerCase()) || cards.some((c) => c.front.toLowerCase() === front.toLowerCase())) return;
    cards.push({ front, back });
  };
  if (/Demo mode: no AI model is connected/.test(input.notes)) {
    const topic = (input.notes.match(/study plan for (.+?) instead of real facts/)?.[1] ?? input.title ?? "this topic").trim();
    const asked = input.notes.match(/^Question to answer: (.+\?)$/m)?.[1];
    const many = isPlural(topic);
    add(asked ?? `What ${many ? "are" : "is"} ${topic}?`, `Write the ${asked ? "answer" : "definition"} from your textbook here. (Demo mode: connect an AI model for real answers.)`);
    add(`Why ${many ? "do" : "does"} ${topic} matter?`, "Its purpose and where it is used.");
    add(`What are the key parts of ${topic}?`, "List the main pieces and what each one does.");
    add(`What causes ${topic}?`, "The conditions or events that make it happen.");
    add(`What ${many ? "do" : "does"} ${topic} lead to?`, "Its main effects or results.");
    add(`Give an example of ${topic}.`, "A real case you can explain in your own words.");
    return { flashcards: cards };
  }
  // Cards from what the notes say: what each defined idea is, and what each connection states.
  const read = readNotes(input.notes, input.title);
  const say = (l: string) => inline(l, input.notes);
  const proof = (ev: string | undefined) => (ev && ev.split(/\s+/).length >= 4 ? ` ${asSentence(ev.replace(/^[^:]{1,60}:\s*/, ""))}` : "");
  const defs: [string, string][] = [];
  const linkCards: [string, string][] = [];
  for (const m of read.maps) {
    for (const c of m.concepts)
      if (c.defined && c.description && c.description !== c.label) defs.push([`What ${isPlural(c.label) ? "are" : "is"} ${say(c.label)}?`, c.description]);
    // Several ideas that all cause (or are part of) the same thing make one list card.
    const groups = new Map<string, string[]>();
    for (const l of m.links) if (l.type === "causes" || l.type === "is_part_of") groups.set(`${l.type}|${l.to}`, [...(groups.get(`${l.type}|${l.to}`) ?? []), l.from]);
    const grouped = new Set<string>();
    for (const [k, from] of groups) {
      if (from.length < 3) continue;
      const [type, to] = k.split("|");
      linkCards.push([type === "causes" ? `What are the causes of ${say(to)} in your notes?` : `Name the parts of ${say(to)} in your notes.`, `${listOf(from.map(say))}.`]);
      grouped.add(k);
    }
    for (const l of m.links) {
      const a = say(l.from), b = say(l.to);
      const many = isPlural(l.from);
      const does = many ? "do" : "does";
      const is = many ? "are" : "is";
      const ev = proof(l.evidence);
      if (grouped.has(`${l.type}|${l.to}`)) continue;
      // Steps written with arrows ("blood → arteries → capillaries") are an order, not a cause.
      if (l.type === "leads_to" && /→|->|=>/.test(l.evidence ?? "")) {
        linkCards.push([`In your notes, what comes after ${a}?`, `${capFirst(b)}. ${(l.evidence ?? "").trim()}`]);
        continue;
      }
      const card: Record<LinkType, [string, string]> = {
        produces: [`What ${does} ${a} produce?`, `${capFirst(b)}.${ev}`],
        requires: [`What ${does} ${a} need?`, `${capFirst(b)}.${ev}`],
        causes: [`What ${does} ${a} cause?`, `${capFirst(b)}.${ev}`],
        leads_to: [`What ${does} ${a} lead to?`, `${capFirst(b)}.${ev}`],
        increases: [`What happens to ${b} when ${a} rises?`, `It rises too.${ev}`],
        decreases: [`What happens to ${b} when ${a} rises?`, `It falls.${ev}`],
        is_part_of: [`What ${is} ${a} part of?`, `${capFirst(b)}.${ev}`],
        is_a: [`What kind of thing ${is} ${a}?`, `${many ? "Kinds" : "A kind"} of ${b}.${ev}`],
        example_of: [`What ${is} ${a} an example of?`, `${capFirst(b)}.${ev}`],
        used_for: [`What ${is} ${a} used for?`, `${capFirst(b)}.${ev}`],
        opposite_of: [`What is the opposite of ${a}?`, `${capFirst(b)}.${ev}`],
        similar_to: [`How ${is} ${a} like ${b}, and how ${many ? "are they" : "is it"} different?`, ev.trim() || `Compare what your notes say about ${a} and ${b}.`],
      };
      linkCards.push(card[l.type]);
    }
  }
  // Alternate: a meaning, then a connection, so the deck mixes "what is" with "how it works".
  for (let i = 0; i < Math.max(defs.length, linkCards.length); i++) {
    if (defs[i]) add(...defs[i]);
    if (linkCards[i]) add(...linkCards[i]);
  }
  // Few connections to ask about: blank out an idea in the notes' own sentences (not the definitions, already asked).
  if (cards.length + (input.avoid?.length ?? 0) < 3) {
    for (const sn of sentences(input.notes).filter((x) => x.split(/\s+/).length >= 6 && !/^[^:]{1,60}:\s/.test(x)).slice(0, count)) {
      const ideas = read.maps.flatMap((m) => m.concepts.map((c) => c.label)).filter((l) => mentions(sn, l));
      const blank = ideas.sort((x, y) => y.length - x.length)[0];
      if (!blank) continue;
      const pattern = blank.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+");
      add(`Fill the gap: ${sn.replace(new RegExp(`\\b${pattern}\\w*`, "i"), "____")}`, sn);
    }
  }
  return { flashcards: cards.length ? cards : [{ front: input.title || "Key idea", back: input.notes.slice(0, 200) }] };
}

export async function runMock<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const fns: Record<Task, (i: never) => unknown> = {
    extract,
    question,
    challenge,
    diagram,
    sketch,
    walkthrough,
    grade,
    chat,
    summaryFeedback,
    summary,
    suggest,
    explain,
    exam,
    mark,
    generate,
    flashcards,
    transcribe: () => {
      throw new Error("Reading handwriting needs the Gemini AI key. Ask the site owner to add GEMINI_API_KEY.");
    },
  };
  return fns[task](input as never) as TaskOut<T>;
}
