// Offline fallback "AI" used when no GEMINI_API_KEY is set (local dev, tests, demo).
// Heuristic, deterministic, and grounded only in the notes.
import type { Task, TaskIn, TaskOut } from "./schemas";
import { LINK_TYPES, definitionLine, inSentence, whyQuestion, type LinkType, type QuestionDepth } from "../types";
import { glyphFor } from "../art/match";
import { everyday } from "../studyGuide";
import { maskTerm } from "../pop";
import { compile } from "../visual/expr";

const STOP = new Set(
  "a an the and or but if then than so of to in on at by for with from into onto about as is are was were be been being it its this that these those there their they them we you your our i he she his her not no yes do does did done can could would should may might will just also very more most less much many some any each every other such own same both all only into over under between through during before after above below up down out off again further once here when where why how what which who whom whose because while until nor too s t don now get got make made use used using one two three first second new like".split(
    " ",
  ),
);

/** Lines that open with a label ("In short:", "Note:") are summaries or asides, not terms. */
const LABEL = /^(in short|in summary|summary|overall|to sum up|key points?|note|notes|tip|remember|example|e\.g)$/i;

/** Plurals that don't end in -s ("What are stomata?"). */
const PLURAL = /^(stomata|bacteria|data|criteria|phenomena|mitochondria|chloroplasts|fungi|nuclei|alveoli|villi|cilia|flagella|larvae|algae|vertebrae|antennae|media|strata|genera|taxa|ova|people|children|teeth|feet|mice|geese|lice|oxen|cacti|stimuli|foci|radii|loci|nebulae|formulae|indices|matrices|vertices|analyses|hypotheses|theses|crises|axes|bases|diagnoses|oases|parentheses|syntheses)$/i;

/** "What are ribosomes?" but "What is osmosis?": a plural name takes "are". */
export function whatIs(term: string): string {
  const last = term.trim().split(/\s+/).pop() ?? "";
  return PLURAL.test(last) || (/[a-z]s$/.test(last) && !/(ss|is|us|ics)$/.test(last)) ? "What are" : "What is";
}

/**
 * "Calvin cycle in stroma" names the Calvin cycle and says where it happens: the name is the part before
 * "in", "inside", "within" or "during", and the place goes with the meaning ("In stroma, ...").
 */
export function splitPlace(term: string): { term: string; place: string } {
  const m = term.trim().match(/^([A-Za-z][\w'-]*(?:\s+[\w'-]+){0,2}?)\s+((?:in|inside|within|during)\s+.+)$/i);
  // "Rise in temperature" and "Change in pressure" are one idea: the word before "in" is not a name on its own.
  if (!m || /\b(rise|increase|decrease|change|changes|drop|fall|growth|role|difference|loss|gain|shift|interest|trust|belief|part|rate|level)$/i.test(m[1])) return { term: term.trim(), place: "" };
  return { term: m[1], place: m[2] };
}

/** "What is the water cycle?": the term as it reads mid-sentence, so only names and acronyms keep their capital. */
function askAbout(term: string, notes: string): string {
  const t = term.trim();
  const first = t.split(/\s+/)[0];
  const proper = /^[A-Z0-9]{2,}/.test(first) || new RegExp(`[a-z,;]\\s+${first.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(notes);
  return proper ? t : t.charAt(0).toLowerCase() + t.slice(1);
}

/** A first line for a picture: a real sentence from the notes, never the overview that only lists topics. */
function captionFrom(notes: string, fallback: string): string {
  const line = sentences(notes)
    .map((x) =>
      x
        .replace(/^>\s*/, "")
        .replace(/^\*\*in short:\*\*\s*/i, "")
        .replace(/\*\*/g, ""),
    )
    .find((x) => x.split(/\s+/).length >= 5 && !/^these notes cover/i.test(x) && !definitionLine(x));
  return line ?? fallback;
}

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

/**
 * A light suffix stemmer after Porter's (tartarus.org/martin/PorterStemmer): enough that
 * "evaporates", "evaporated" and "evaporation" meet, without a dictionary. Each rule keeps a
 * minimum stem so short words ("speed", "water") stay whole.
 */
const SUFFIXES: [RegExp, string, number][] = [
  [/ational$/, "ate", 3],
  [/izations?$/, "ize", 3],
  [/ations?$/, "", 3],
  [/ating$/, "", 3],
  [/ated$/, "", 3],
  [/ates$/, "", 3],
  [/ate$/, "", 3],
  [/ions?$/, "", 4],
  [/ies$/, "y", 2],
  [/ings?$/, "", 3],
  [/edly$/, "", 4],
  [/ly$/, "", 4],
  [/ed$/, "", 4],
  [/es$/, "", 3],
  [/(?<!s)s$/, "", 3],
  [/e$/, "", 3],
];
function stem(w: string) {
  for (const [re, to, min] of SUFFIXES) {
    const m = w.match(re);
    if (!m) continue;
    const root = w.slice(0, w.length - m[0].length);
    if (root.length >= min) return (root + to).replace(/e$/, "");
  }
  return w;
}

/**
 * How well an answer matches a reference, ignoring words that only name the ideas being asked
 * about (so "condensation precipitation" isn't a reason). `hits` is how many real content words
 * the answer shares with the reference; `precision` is the share of the answer that is on point.
 */
function contentMatch(answer: string, reference: string, ignore = ""): { hits: number; precision: number; size: number } {
  const skip = new Set(words(ignore).map(stem));
  const A = new Set(
    words(answer)
      .map(stem)
      .filter((w) => !skip.has(w)),
  );
  const R = new Set(
    words(reference)
      .map(stem)
      .filter((w) => !skip.has(w)),
  );
  if (!A.size || !R.size) return { hits: 0, precision: 0, size: A.size };
  let hits = 0;
  for (const w of A) if (R.has(w)) hits++;
  return { hits, precision: hits / A.size, size: A.size };
}

/** correct | partial | incorrect from a content match. */
function judge(m: { hits: number; precision: number }): "correct" | "partial" | "incorrect" {
  if (m.hits >= 3 && m.precision >= 0.4) return "correct";
  if (m.hits >= 2 && m.precision >= 0.25) return "partial";
  if (m.hits >= 1 && m.precision >= 0.5) return "partial";
  return "incorrect";
}

function overlap(a: string, b: string): number {
  const A = new Set(words(a).map(stem));
  const B = new Set(words(b).map(stem));
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / Math.min(A.size, B.size);
}

/** `tight` breaks ties toward the sentence most about the query, so a definition beats a line that lists everything. */
function bestSentences(notes: string, query: string, k = 2, tight = false): string[] {
  return sentences(notes)
    .filter((s) => s.split(/\s+/).length >= 4) // headings aren't evidence
    .filter((s) => !/^(>\s*)?(\*\*in short:\*\*\s*)?these notes cover/i.test(s.trim())) // nor the line that only lists topics
    .map((s) => {
      const score = overlap(s, query);
      const density = score ? (score * Math.min(words(query).length, words(s).length)) / words(s).length : 0;
      return { s, score, density };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (tight ? b.density - a.density : 0))
    .filter((x, i, all) => all.findIndex((y) => same(y.s) === same(x.s)) === i) // the same line in the notes and the guide counts once
    .reduce<{ s: string; score: number }[]>((picked, x, _i, all) => {
      if (picked.length >= k || picked.includes(x)) return picked;
      // After the best line, prefer one that covers a word of the question the picks so far don't.
      const covered = new Set(words(picked.map((p) => p.s).join(" ")).map(stem));
      const fresh = (t: string) => words(query).some((w) => !covered.has(stem(w)) && words(t).map(stem).includes(stem(w)));
      const next = picked.length ? (all.find((y) => !picked.includes(y) && fresh(y.s)) ?? x) : x;
      return [...picked, next];
    }, [])
    .map((x) => x.s);
}

/** A description that already opens with its own label ("Evaporation: the sun…") loses that label. */
function stripLabel(desc: string, label: string) {
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return desc.replace(new RegExp(`^\\s*${esc}\\s*[:\\-–—]\\s*`, "i"), "");
}

const same = (t: string) =>
  t
    .toLowerCase()
    .replace(/\*\*|[^a-z0-9 ]/g, "")
    .trim();

function quote(s: string) {
  return s.split(/\s+/).slice(0, 20).join(" ");
}

function titleCase(s: string) {
  return s.replace(/(^|[\s-])(\w)/g, (_, pre: string, c: string) => pre + c.toUpperCase());
}

function extract(input: TaskIn<"extract">): TaskOut<"extract"> {
  const sents = sentences(input.notes);
  // Candidate concepts: "Term:" / "Term -" definitions, capitalized phrases, frequent words.
  const counts = new Map<string, number>();
  const firstSentence = new Map<string, string>();
  const defined = new Set<string>();
  const add = (term: string, s: string, weight = 1) => {
    const t = term
      .trim()
      .replace(/[^\w\s'-]/g, "")
      .replace(/\s+/g, " ");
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
  // Notes that define their terms ("Evaporation: ...") name their own ideas: use those, in the notes' order,
  // rather than guessing from which words come up most.
  const ranked = defined.size >= 4 ? [...counts.entries()].filter(([t]) => defined.has(t)) : [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const chosen: string[] = [];
  for (const [term] of ranked) {
    if (chosen.some((c) => c.includes(term) || term.includes(c))) continue;
    chosen.push(term);
    if (chosen.length >= 24) break;
  }
  const concepts = chosen.map((t) => {
    const s = firstSentence.get(t) ?? "";
    return { label: t.charAt(0).toUpperCase() + t.slice(1), description: s.length > 180 ? s.slice(0, 177) + "..." : s, sourceQuote: quote(s) };
  });
  const perMap = concepts.length > 12 ? Math.ceil(concepts.length / Math.ceil(concepts.length / 10)) : concepts.length;
  const maps: TaskOut<"extract">["maps"] = [];
  for (let i = 0; i < concepts.length; i += perMap) {
    const chunk = concepts.slice(i, i + perMap);
    if (chunk.length >= 2) maps.push({ title: `${chunk[0].label} to ${chunk[chunk.length - 1].label}`, concepts: chunk, links: guessLinks(chunk, sents) });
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

/** Does the sentence say how its ideas relate (a cause, a part, a need), or does it only mention them together? */
function statesRelation(sentence: string): boolean {
  return guessType(sentence) !== "leads_to" || /\b(leads? to|results? in|becomes?|then|so that|because|therefore|which)\b/i.test(sentence);
}

/** Demo links: a concept links to another when its sentence in the notes mentions it. */
function guessLinks(concepts: { label: string; description: string }[], sents: string[]): TaskOut<"extract">["maps"][number]["links"] {
  const out: TaskOut<"extract">["maps"][number]["links"] = [];
  const has = (a: string, b: string) => out.some((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
  const mentions = (text: string, label: string) => overlap(text, label) >= 0.5;
  for (const a of concepts) {
    for (const b of concepts) {
      if (a === b || has(a.label, b.label)) continue;
      // Two ideas in one sentence are only connected when the sentence says how.
      if (mentions(a.description, b.label) && statesRelation(a.description)) out.push({ from: a.label, to: b.label, type: guessType(a.description) });
    }
  }
  // Concepts with no link yet: join them to a concept they share a sentence with.
  for (const a of concepts) {
    if (out.some((l) => l.from === a.label || l.to === a.label)) continue;
    const s = sents.find((x) => statesRelation(x) && mentions(x, a.label) && concepts.some((b) => b !== a && mentions(x, b.label)));
    if (!s) continue;
    // What comes just before it in the sentence and is joined to it by a relation ("condensation leads to
    // precipitation" joins precipitation to condensation, not to the chain's first idea; "runoff and
    // infiltration" joins nothing, since "and" says no more than that both happen).
    const low = s.toLowerCase();
    const stem = (label: string) => label.toLowerCase().split(/\s+/)[0].slice(0, 6);
    const atA = low.indexOf(stem(a.label));
    if (atA < 0) continue;
    const before = concepts
      .filter((c) => c !== a && !has(a.label, c.label) && mentions(s, c.label))
      .map((c) => ({ c, at: low.lastIndexOf(stem(c.label), atA - 1) }))
      .filter((x) => x.at >= 0 && x.at < atA && statesRelation(low.slice(x.at, atA)))
      .sort((x, y) => y.at - x.at)[0];
    // First in the chain: what comes just after it, joined the same way.
    const after = before
      ? undefined
      : concepts
          .filter((c) => c !== a && !has(a.label, c.label) && mentions(s, c.label))
          .map((c) => ({ c, at: low.indexOf(stem(c.label), atA + 1) }))
          .filter((x) => x.at > atA && statesRelation(low.slice(atA, x.at)))
          .sort((x, y) => x.at - y.at)[0];
    if (before) out.push({ from: before.c.label, to: a.label, type: guessType(low.slice(before.at, atA)) });
    else if (after) out.push({ from: a.label, to: after.c.label, type: guessType(low.slice(atA, after.at)) });
  }
  // Notes about a cycle or a process list its steps in order: each step leads to the next.
  // The order is the one the running text tells them in, not the order of a list of definitions, and two
  // steps one sentence only names together ("runoff flows into rivers and infiltration soaks in") are not chained.
  if (out.length < concepts.length / 2 && concepts.length >= 3 && /\b(cycle|process|steps?|stages?|phases?|sequence|pathway)\b/i.test(sents.join(" "))) {
    const stem = (label: string) => label.toLowerCase().split(/\s+/)[0].slice(0, 6);
    // Not definitions, and not a sentence that only lists the ideas ("these notes cover a, b, c and d").
    const prose = sents.filter((x) => !/^[^:]{1,60}:/.test(x.trim()) && (statesRelation(x) || concepts.filter((c) => mentions(x, c.label)).length < 4));
    // Only when the running text walks through most of the steps; otherwise the definitions are the order.
    const inProse = concepts.filter((c) => prose.some((x) => mentions(x, c.label))).length;
    const told = inProse >= Math.max(3, concepts.length / 2) ? prose : sents;
    const firstAt = (c: { label: string }) => told.findIndex((x) => mentions(x, c.label));
    const steps =
      told === sents
        ? concepts
        : concepts
            .filter((c) => firstAt(c) >= 0)
            .sort((a, b) => firstAt(a) - firstAt(b) || told[firstAt(a)].toLowerCase().indexOf(stem(a.label)) - told[firstAt(b)].toLowerCase().indexOf(stem(b.label)));
    const onlyListed = (a: { label: string }, b: { label: string }) =>
      told.some((x) => {
        const low = x.toLowerCase();
        const i = low.indexOf(stem(a.label));
        const j = low.indexOf(stem(b.label), i + 1);
        return i >= 0 && j > i && !statesRelation(low.slice(i, j));
      });
    for (let i = 0; i + 1 < steps.length; i++) {
      const [a, b] = [steps[i], steps[i + 1]];
      if (!has(a.label, b.label) && !onlyListed(a, b)) out.push({ from: a.label, to: b.label, type: "leads_to" });
    }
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
  const a = inSentence(source.label, input.notes);
  const b = inSentence(target.label, input.notes);
  const v = verb(type);
  const depth: QuestionDepth = input.depth ?? "explain";
  const related = input.related?.[0];
  const templates: Record<QuestionDepth, string[]> = {
    explain: [
      `${whyQuestion(a, type, b)} Walk me through it in your own words.`,
      `What’s the mechanism behind "${a} ${v} ${b}"? Explain it step by step.`,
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
            `Imagine there’s suddenly much more ${a}. What happens to ${b}, and why?`,
            `Give a real-world example where ${a} ${v} ${b}. What’s happening in it?`,
            `A classmate’s experiment changes ${a}. Use this link to predict what happens to ${b}.`,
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
      `What’s a common mistake people make about how ${a} relates to ${b}? Why is it wrong?`,
    ],
  };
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
    input.mode === "myth" && input.myth ? `${input.myth.correction}` : `${input.link?.explanation ?? ""} ${input.link?.source.description ?? ""} ${input.link?.target.description ?? ""}`;
  const ctx = input.link ? `${input.link.source.label} ${input.link.target.label}` : (input.myth?.statement ?? "");
  const evidence = bestSentences(input.notes, `${ctx} ${reference}`, 3);
  const refText = `${reference} ${evidence.join(" ")}`;
  const match = contentMatch(ans, refText, ctx);
  const judged = judge(match);
  const sources = evidence.map(quote);
  if (judged === "correct") {
    return {
      ...base,
      verdict: "correct",
      excellent: match.hits >= 5 && match.precision >= 0.6,
      feedback: "Yes, that is the key reason.",
      followUp: "",
      sources,
    };
  }
  const verdict = judged;
  const hintSentence = evidence[0] ?? reference;
  const keyWords = words(hintSentence)
    .filter((w) => !words(ctx).includes(w))
    .slice(0, 3);
  const misconception =
    input.recentWrong.length >= 2 && input.link && verdict === "incorrect"
      ? {
          title: `Mixing up ${input.link.source.label} and ${input.link.target.label}`,
          statement: `${input.link.source.label} and ${input.link.target.label} work the same way.`,
          correction: hintSentence || `They play different roles: ${input.link.source.label} ${verb(input.link.type)} ${inSentence(input.link.target.label, input.notes)}.`,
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
          ? `So ${inSentence(input.link.source.label, input.notes)} ${verb(input.link.type)} ${inSentence(input.link.target.label, input.notes)} because of this.`
          : (input.myth?.correction ?? ""),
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
  const pattern = idea
    .split(/\s+/)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return quote(line)
    .replace(new RegExp(`\\b${pattern}\\w*`, "i"), "___")
    .replace(/[.!?]+$/, "");
}

const STUCK = /^(i\s*(don'?t|do not)\s*know|idk|dunno|no idea|not sure|pass|skip|just tell me|tell me|\?+)/i;

type Say = Pick<TaskOut<"chat">, "message" | "kind"> & Partial<TaskOut<"chat">>;
const say = (r: Say): TaskOut<"chat"> => ({ assessment: NO_ASSESSMENT, countsAsAttempt: false, sources: [], outsideNotes: false, saveable: null, ...r });

/** Demo "Drill me": lines from the notes with their key idea left out, marked by word matching. */
function drill(input: TaskIn<"chat">): TaskOut<"chat"> {
  const last = input.messages[input.messages.length - 1]?.text ?? "";
  const tutor = input.messages.filter((m) => m.role === "lin").map((m) => m.text);
  const weak =
    (input.learner ?? "")
      .match(/Weak: ([^.]+)\./)?.[1]
      ?.split(";")
      .map((w) => w.trim()) ?? [];
  const facts = sentences(input.notes)
    .filter((f) => f.split(/\s+/).length >= 6 && f.length < 220)
    .map((f) => ({ f, idea: keyIdeas([f], "").sort((a, b) => b.length - a.length)[0] ?? "" }))
    .filter((x) => x.idea)
    .map((x) => ({ ...x, gap: cloze([x.f], x.idea) }))
    .filter((x) => x.gap.includes("___"))
    .sort((a, b) => Number(weak.some((w) => b.f.toLowerCase().includes(w.toLowerCase()))) - Number(weak.some((w) => a.f.toLowerCase().includes(w.toLowerCase()))));
  if (!facts.length) return say({ message: "There isn't enough in these notes to ask about yet. Add some more first.", kind: "question", outsideNotes: true });
  const asked = facts.filter((x) => tutor.some((t) => t.includes(x.gap)));
  const ask = (x: (typeof facts)[number]) => `Here is a line from your notes: "${x.gap}". What fills the gap, and why?`;
  const at = [...tutor]
    .reverse()
    .map((t) => facts.find((x) => t.includes(x.gap)))
    .find(Boolean);
  if (!at) return say({ message: ask(facts[0]), kind: "question", sources: [] });
  const next = facts.find((x) => !asked.includes(x)) ?? facts[(facts.indexOf(at) + 1) % facts.length];
  const sources = [quote(at.f)];
  const followedUp = !tutor[tutor.length - 1]?.includes(at.gap);
  if (STUCK.test(last.trim()) || last.trim().length < 2) {
    if (input.allowReveal) return say({ message: `It's ${at.idea}: ${at.f} Next. ${ask(next)}`, kind: "reveal", sources });
    return say({ message: `Let's narrow it. It starts with "${at.idea[0]}". ${ask(at)}`, kind: "hint", sources, assessment: { right: [], missing: at.idea, wrong: "" } });
  }
  const right = mentions(last, at.idea) || overlap(last, at.f) >= 0.5;
  const reason = /\b(because|since|so that|so |therefore|which|means|due to)\b/i.test(last) || last.trim().split(/\s+/).length >= 8;
  if (right && (reason || followedUp))
    return say({
      message: `Right: "${at.idea}" is what the line turns on. Now a different one. ${ask(next)}`,
      kind: "praise",
      countsAsAttempt: true,
      sources,
      assessment: { right: [at.idea], missing: "", wrong: "" },
    });
  if (right)
    return say({
      message: `"${at.idea}" is right, but you haven't said why. What makes it that and not something else?`,
      kind: "question",
      countsAsAttempt: true,
      sources,
      assessment: { right: [at.idea], missing: "the reason", wrong: "" },
    });
  if (input.allowReveal)
    return say({ message: `It's ${at.idea}: ${at.f} Next. ${ask(next)}`, kind: "reveal", countsAsAttempt: true, sources, assessment: { right: [], missing: at.idea, wrong: quote(last) } });
  return say({
    message: /^(maybe|i think|i guess|perhaps|probably)\b/i.test(last.trim())
      ? `That reads like a guess. What in your notes would you base it on? ${ask(at)}`
      : `If that were so, how would this line read? ${ask(at)}`,
    kind: "question",
    countsAsAttempt: true,
    sources,
    assessment: { right: [], missing: at.idea, wrong: quote(last) },
  });
}

/** Demo "Challenge me": the usual weak points of an argument, one at a time. */
function challengeTalk(input: TaskIn<"chat">): TaskOut<"chat"> {
  const students = input.messages.filter((m) => m.role === "student");
  const last = students[students.length - 1]?.text ?? "";
  if (students.length === 1 && last.split(/\s+/).length < 5) return say({ message: "State it in one sentence first: what are you claiming, or what is your plan?", kind: "question" });
  const line = bestSentences(input.notes, last, 1)[0];
  const turns = students.length - 1;
  if (turns >= 5)
    return say({ message: `Here is where it stands. You have defended it ${turns} times. Still open: the evidence that would prove it wrong. Fix that first.`, kind: "check", countsAsAttempt: true });
  const asks = [
    line ? `Your notes say: "${quote(line)}". How does that fit with what you are claiming?` : "What is the strongest piece of evidence for that?",
    "What are you assuming there that you haven't said?",
    "What would you expect to see if you were wrong?",
    "What other explanation fits the same facts just as well?",
    "Is your conclusion wider than your evidence? Where would you draw the line?",
  ];
  return say({ message: asks[turns % asks.length], kind: "question", countsAsAttempt: turns > 0, sources: line ? [quote(line)] : [] });
}

/** Demo "Say it another way". */
function another(input: TaskIn<"chat">): TaskOut<"chat"> {
  const reply = [...input.messages].reverse().find((m) => m.role === "lin")?.text ?? "";
  const line = bestSentences(input.notes, reply, 1)[0] ?? reply;
  const head = { simpler: "In plainer words", compare: "Think of it as a recipe, where each step needs the one before it", example: "One case from your notes", steps: "Step by step" }[
    input.rephrase || "simpler"
  ];
  return say({ message: `${head}: ${line} Does that version make sense, and what would you add?`, kind: "reveal", sources: [quote(line)] });
}

function recap(input: TaskIn<"recap">): TaskOut<"recap"> {
  const avoid = new Set((input.avoid ?? []).map((a) => a.trim().toLowerCase()));
  const said = input.messages.filter((m) => m.role === "student").map((m) => m.text);
  const all = input.messages.map((m) => m.text).join(" ");
  const about = bestSentences(input.notes, all, 5);
  const learned = about.filter((f) => said.some((t) => overlap(t, f) >= 0.5)).slice(0, 4);
  const shaky = about.filter((f) => !learned.includes(f)).slice(0, 3);
  const cards: TaskOut<"recap">["cards"] = [];
  for (const f of [...shaky, ...learned]) {
    const idea = keyIdeas([f], "").sort((a, b) => b.length - a.length)[0];
    const front = idea ? `${cloze([f], idea).replace("___", "____")}.` : "";
    if (idea && front.includes("____") && !avoid.has(front.toLowerCase())) cards.push({ front, back: idea });
  }
  const first = keyIdeas(shaky.length ? shaky : about, "")[0] ?? input.title ?? "this";
  return { learned, shaky, cards: cards.slice(0, 6), ask: shaky[0] ? [`What else explains this: "${quote(shaky[0])}"?`] : [], next: `Drill me on ${inSentence(first, input.notes)}` };
}

function chat(input: TaskIn<"chat">): TaskOut<"chat"> {
  if (input.rephrase && input.messages.some((m) => m.role === "lin")) return another(input);
  if (input.mode === "drill") return drill(input);
  if (input.mode === "challenge") return challengeTalk(input);
  const students = input.messages.filter((m) => m.role === "student");
  const tutor = input.messages.filter((m) => m.role === "lin").map((m) => m.text.toLowerCase());
  const last = students[students.length - 1]?.text ?? "";
  const guide = input.mode === "guide";
  // Guide mode carries the question being worked on (the app sends it; older callers fall back to the first message).
  // It's a new question when the goal is the message just sent.
  const norm = (t: string) => t.trim().toLowerCase();
  // Explain mode: the goal is the latest message that asks something, so a second question isn't marked as an answer.
  const asks = (t: string) => /\?\s*$/.test(t.trim()) || /^(what|why|how|when|where|who|which|explain|describe|define|tell me|is|are|does|do|can|could)\b/i.test(t.trim());
  const lastAsk = [...students].reverse().find((m) => asks(m.text))?.text;
  const goal = guide ? input.goal || (students.length > 1 ? (students[0]?.text ?? last) : last) : (lastAsk ?? students[0]?.text ?? "");
  const isNewQuestion = guide ? norm(goal) === norm(last) : students.length === 1 || asks(last);
  // The same line can sit in the notes twice (in a section and under Key terms): say it once.
  const plain = (t: string) =>
    t
      .replace(/\*\*/g, "")
      .replace(/^[>\s-]+/, "")
      .trim()
      .toLowerCase();
  const once = (xs: string[]) => xs.filter((x, i) => xs.findIndex((y) => plain(y) === plain(x)) === i);
  const evidence = once(bestSentences(input.notes, goal, 4, !guide)).slice(0, 3);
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
  // Name the idea after the term a line defines ("Runoff: water that..."), else its first two words.
  const term = evidence[0].match(/^[-*\s]*\**([A-Za-z][^:.*]{1,38})\**:/)?.[1];
  const saveable = { label: titleCase(term ?? (words(evidence[0]).slice(0, 2).join(" ") || "New idea")), description: evidence[0].slice(0, 200) };

  // Explain mode: answer, or say what landed in an explanation and what to add.
  if (!guide) {
    if (isNewQuestion || lowEffort) {
      // Every idea the question names gets its own line from the notes, so "How does A relate to B?" covers both.
      const defs = definitions(input.notes);
      const named = defs.filter((d) =>
        words(goal)
          .map(stem)
          .some((w) => words(d.term).map(stem).includes(w)),
      );
      // "Explain the water cycle simply": the big picture is the lines that say how the ideas connect, not
      // whichever definitions happen to share a word with the topic's name.
      const overview = !named.length && /\b(simply|simple|overview|summar\w*|big picture|basics|in short)\b/i.test(goal);
      const joins = overview
        ? sentences(input.notes)
            .map((sn) => sn.replace(/\*\*/g, ""))
            .filter((sn) => !/^[^:]{1,40}:/.test(sn) && statesRelation(sn) && defs.filter((d) => overlap(sn, d.term) > 0).length >= 2)
        : [];
      const lines = once([...joins, ...named.map((d) => bestSentences(input.notes, d.term, 1, true)[0]).filter(Boolean), ...evidence]).slice(0, Math.max(2, Math.min(3, named.length + 1)));
      return { assessment: NO_ASSESSMENT, message: lines.join(" "), kind: "reveal", countsAsAttempt: false, sources: lines.map(quote), outsideNotes: false, saveable: null };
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
      message: missing
        ? `Let's make it smaller. Here's a line from your notes: "${cloze(evidence, missing)}". What fills the gap?`
        : "Let's make it smaller. What is one thing your notes say about this?",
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
    feedback: score >= 70 ? "Great recall! You captured most of the big ideas." : "A start. Work on the missing ideas below, then compare with the key points.",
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
      const a = cs[i],
        b = cs[j];
      if (overlap(a.description ?? "", b.label) > 0) links.push({ source: a.id, target: b.id, type: guessType(a.description ?? "") });
    }
  }
  return { links };
}

/** Demo diagram: the template, plus a picture when the notes give enough to draw one. */
function diagram(input: TaskIn<"diagram">): TaskOut<"diagram"> {
  const base = diagramBase(input);
  const visual = demoVisual(input);
  return visual ? { ...base, visual } : base;
}

// A few places the demo can put on a map without a model. Real output gives any place's coordinates.
const PLACES: Record<string, [number, number]> = {
  rome: [12.5, 41.9], athens: [23.7, 38], constantinople: [29, 41], istanbul: [29, 41], alexandria: [29.9, 31.2], cairo: [31.2, 30],
  jerusalem: [35.2, 31.8], baghdad: [44.4, 33.3], damascus: [36.3, 33.5], persepolis: [52.9, 29.9], babylon: [44.4, 32.5], carthage: [10.3, 36.9],
  samarkand: [67, 39.7], kashgar: [76, 39.5], "chang'an": [108.9, 34.3], "xi'an": [108.9, 34.3], beijing: [116.4, 39.9], delhi: [77.2, 28.6],
  venice: [12.3, 45.4], genoa: [8.9, 44.4], paris: [2.35, 48.85], london: [-0.1, 51.5], berlin: [13.4, 52.5], moscow: [37.6, 55.75],
  vienna: [16.4, 48.2], madrid: [-3.7, 40.4], lisbon: [-9.1, 38.7], amsterdam: [4.9, 52.4], waterloo: [4.4, 50.7], normandy: [-0.6, 49.2],
  stalingrad: [44.5, 48.7], hiroshima: [132.5, 34.4], tokyo: [139.7, 35.7], "new york": [-74, 40.7], washington: [-77, 38.9], boston: [-71.1, 42.4],
  philadelphia: [-75.2, 40], mecca: [39.8, 21.4], medina: [39.6, 24.5], timbuktu: [-3, 16.8], calicut: [75.8, 11.3], goa: [73.8, 15.5],
  "cape of good hope": [18.5, -34.4], mexico: [-99.1, 19.4], tenochtitlan: [-99.1, 19.4], cuzco: [-72, -13.5], havana: [-82.4, 23.1],
};

/** A picture for the demo: a plot when the notes hold "y = ..." maths, a map when they name places. */
function demoVisual(input: TaskIn<"diagram">): TaskOut<"diagram">["visual"] | undefined {
  const empty = { plate: "", style: "", formula: "", axes: [], fns: [], x: [], y: [], marks: [], lines: [], region: "", areas: [] };
  const text = `${input.title}\n${input.notes}`;
  const eq = [...text.matchAll(/\b(?:y|f\(x\)|g\(x\))\s*=\s*([0-9x+\-*/^(). a-z√π]{2,40}?)(?=[,;.\n]|$|\s{2})/gi)]
    .map((m) => m[1].trim())
    .filter((e) => /x/.test(e) && compile(e));
  if (eq.length) {
    const fns = [...new Set(eq)].slice(0, 3).map((e, i) => ({ expr: e, label: i ? `g(x) = ${e}` : `f(x) = ${e}`, detail: "" }));
    const f = compile(fns[0].expr)!;
    const marks: { label: string; detail: string; x: number; y: number; when: string; series: string }[] = [];
    // Turning points of the first function, found numerically.
    for (let x = -4.95; x < 5 && marks.length < 3; x += 0.05) {
      const a = f(x - 0.05), b = f(x), c = f(x + 0.05);
      if ([a, b, c].every(Number.isFinite) && ((b > a && b > c) || (b < a && b < c))) {
        const r = Math.round(x * 10) / 10;
        marks.push({ label: b > a ? "Local max" : "Local min", detail: `The slope is zero here, at x = ${r}.`, x: r, y: Math.round(f(r) * 100) / 100, when: "", series: "" });
      }
    }
    return { ...empty, type: "plot", fns, x: [-5, 5], marks };
  }
  const lower = text.toLowerCase();
  const found = Object.entries(PLACES).filter(([n]) => new RegExp(`\\b${n}\\b`).test(lower));
  if (found.length >= 2) {
    const seen = new Set<string>();
    const marks = found
      .filter(([, c]) => !seen.has(c.join()) && !!seen.add(c.join()))
      .sort((a, b) => lower.indexOf(a[0]) - lower.indexOf(b[0]))
      .slice(0, 10)
      .map(([n, [x, y]]) => ({ label: titleCase(n), detail: bestSentences(input.notes, n, 1)[0] ?? "", x, y, when: "", series: "" }));
    const route = /route|trade|journey|voyage|march|campaign|road|path/.test(lower);
    return { ...empty, type: "map", region: "", marks, lines: route ? [{ kind: "route" as const, through: marks.map((m) => m.label), range: [], points: [], label: "", detail: "" }] : [] };
  }
  return undefined;
}

function diagramBase(input: TaskIn<"diagram">): TaskOut<"diagram"> {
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
  concepts = concepts.slice(0, 8);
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
        items: [
          { ...item(eqm ?? { label: "Equilibrium", description: why("equilibrium") || "The price where supply equals demand." }), parent: "", col: 10 },
          ...concepts
            .filter((c) => c !== eqm)
            .slice(0, 5)
            .map(item),
        ],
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
  const eq =
    !focus &&
    (!input.prefer || input.prefer === "auto" || input.prefer === "balance") &&
    input.notes.match(/([A-Za-z][\w ]{1,30}?)\s*=\s*([A-Za-z][\w ]{1,30}?(?:\s*\+\s*[A-Za-z][\w ]{1,30}?)+)\s*(?:[.\n]|$)/);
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
    return {
      ...blank,
      kind: "compare",
      title: input.title,
      caption: `${a.label} and ${b?.label ?? "the rest"}, side by side.`,
      items,
      edges: [],
      sides: { left: a.label, right: b?.label ?? "Others" },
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
  const firstSentence = captionFrom(
    input.notes,
    kind === "cycle"
      ? "Each step leads to the next, and the last leads back to the first."
      : kind === "cause_effect"
        ? "Follow the arrows: each shows how one idea leads to the next."
        : "How the ideas in your notes fit together.",
  );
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
      shapes.push({
        ...blankShape,
        kind: "arrow",
        x: p.x + ((q.x - p.x) / d) * pad,
        y: p.y + ((q.y - p.y) / d) * pad,
        x2: q.x - ((q.x - p.x) / d) * pad,
        y2: q.y - ((q.y - p.y) / d) * pad,
        color: "orange",
        text: t.verb,
        about: bestSentences(input.notes, st, 1)[0] ?? `${st}.`,
      });
      break;
    }
  }
  ideas.forEach((c, i) => {
    const p = at(i);
    const about = c.description || bestSentences(input.notes, c.label, 1)[0] || "";
    const known = glyphFor(c.label, about);
    shapes.push(
      known
        ? { ...blankShape, kind: "picture", ...p, w: 15, text: c.label, about }
        : { ...blankShape, kind: "circle", ...p, w: 15, h: 15, color: (["blue", "green", "yellow", "purple", "orange"] as const)[i % 5], text: c.label, about },
    );
    if (known) shapes.push({ ...blankShape, kind: "label", x: p.x, y: p.y + 12.5, text: c.label });
  });
  const outdoors = /sun|rain|cloud|river|ocean|plant|tree|soil|mountain|weather/i.test(ideas.map((c) => c.label).join(" "));
  return { title: input.title, caption: captionFrom(input.notes, "How the ideas in your notes fit together."), background: outdoors ? "sky" : "paper", shapes };
}

/** Demo walkthrough: one sentence from the notes per link. The screen already shows the link as the step's
 * title, so a step neither repeats it nor says where the sentence came from (the intro says that once),
 * and no sentence is used for two steps. */
function walkthrough(input: TaskIn<"walkthrough">): TaskOut<"walkthrough"> {
  const used = new Set<string>();
  const steps = input.links.map((l) => {
    const ends = (input.concepts ?? []).filter((c) => mentions(l.statement, c.label));
    const fresh = bestSentences(input.notes, l.statement, 6).filter((x) => !used.has(x.trim().toLowerCase()));
    const touches = (x: string) => ends.filter((c) => mentions(x, c.label)).length;
    const evidence = fresh.find((x) => touches(x) >= 2) ?? fresh.find((x) => ends[0] && mentions(x, ends[0].label)) ?? fresh.find((x) => touches(x) >= 1) ?? fresh[0];
    if (evidence) used.add(evidence.trim().toLowerCase());
    const line = evidence?.trim().replace(/^[-*•]\s*/, "");
    return { id: l.id, say: line ? (/[.!?]$/.test(line) ? line : `${line}.`) : `${l.statement}.` };
  });
  return {
    intro: `Let's walk through ${input.title} one connection at a time, using your notes.`,
    steps,
    outro: "That is the whole picture. Next, try explaining it back without looking.",
  };
}

/** Demo "explain it back": which ideas did the explanation touch, and what do the notes say about the rest. */
function explain(input: TaskIn<"explain">): TaskOut<"explain"> {
  const covered: string[] = [];
  const missing: TaskOut<"explain">["missing"] = [];
  const stemsOf = (text: string) => new Set(words(text).map(stem));
  const said = stemsOf(input.explanation);
  // Described without its name ("the droplets get heavy and fall as rain or snow" is precipitation): most of
  // what the notes say about it, in at least three words.
  const described = (desc: string, heard = said) => {
    const d = [...new Set(words(desc).map(stem))];
    const hit = d.filter((w) => heard.has(w)).length;
    return hit >= 3 && hit / d.length >= 0.4;
  };
  const touches = (text: string, c: { label: string; description?: string }) => overlap(text, c.label) > 0 || (!!c.description && described(c.description, stemsOf(text)));
  for (const c of input.concepts) {
    if (touches(input.explanation, c)) covered.push(c.label);
    else missing.push({ idea: c.label, fix: c.description || bestSentences(input.notes, c.label, 1)[0] || c.label });
  }
  // A link is explained when one sentence, or two in a row, says how its two ideas connect, by name or by
  // what they are ("the vapour cools into droplets, which make clouds" is condensation producing clouds).
  const told = sentences(input.explanation);
  const cause = /\b(which|so|then|because|therefore|leads? to|causes?|makes?|produces?|forms?|results? in|turns? into)\b/i;
  const linkSaid = (st: string) => {
    const ends = input.concepts.filter((c) => st.toLowerCase().includes(c.label.toLowerCase()));
    if (ends.length < 2) return false;
    const [a, b] = ends;
    // One sentence with both, or one idea closing a sentence and the other in the next one that follows on.
    return told.some(
      (x, i) => (touches(x, a) && touches(x, b) && cause.test(x)) || (i > 0 && cause.test(x) && ((touches(told[i - 1], a) && touches(x, b)) || (touches(told[i - 1], b) && touches(x, a)))),
    );
  };
  for (const st of input.links) {
    if (overlap(input.explanation, st) >= 0.6 || linkSaid(st)) continue;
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
    feedback: !top
      ? "You covered every idea in this topic. Next time, add the reasons that connect them."
      : `You have ${covered.length} of ${total} ideas. Start with ${top.idea}: it is the biggest gap.`,
    followUp: top ? `Where does ${top.idea} fit in? Explain it in a sentence or two.` : "",
  };
}

/** Demo exam: multiple choice from concept definitions, written questions from the links. */
function exam(input: TaskIn<"exam">): TaskOut<"exam"> {
  const all = input.topics.flatMap((t) => t.concepts.map((c) => ({ ...c, topic: t.title })));
  // A description has to say something beyond the name: "Clouds are carried" would ask "_____ are carried".
  const described = all.filter((c) => {
    const d = stripLabel(c.description ?? "", c.label);
    const name = new Set(words(c.label).map(stem));
    return d.length > 12 && words(d).filter((w) => !name.has(stem(w))).length >= 3;
  });
  const mask = (text: string, label: string) => text.replace(new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "_____");
  const choice: TaskOut<"exam">["questions"] = described.map((c, i) => {
    const wrong = all
      .filter((o) => o.label !== c.label)
      .sort((a, b) => ((a.label.length * 7 + i * 3) % 11) - ((b.label.length * 7 + i * 3) % 11))
      .slice(0, 3)
      .map((o) => o.label);
    while (wrong.length < 3) wrong.push(["None of these", "It is not in the notes", "All ideas equally"][wrong.length]);
    // A second paper puts the right answers in other places.
    const at = (i + (input.avoid?.length ? 2 : 0)) % 4;
    const options = [...wrong];
    options.splice(at, 0, c.label);
    return {
      type: "choice",
      topic: c.topic,
      prompt: `Which idea fits this description? "${mask(stripLabel(c.description!, c.label), c.label)}"`,
      options,
      answer: at,
      model: `${c.label}: ${stripLabel(c.description!, c.label)}`,
    };
  });
  const short: TaskOut<"exam">["questions"] = input.topics.flatMap((t) =>
    t.links.map((st) => {
      let q = `Explain in your own words: ${st}.`;
      let ends: string[] = [];
      for (const lt of LINK_TYPES) {
        const at = st.indexOf(` ${lt.verb} `);
        if (at > 0) {
          ends = [st.slice(0, at).trim(), st.slice(at + lt.verb.length + 2).trim()];
          q = whyQuestion(ends[0], lt.id, ends[1], input.notes);
          break;
        }
      }
      // The model answer says what happens at each end (that is the reason), not only the line naming the link.
      const defs = ends
        .map((e) => t.concepts.find((c) => c.label.toLowerCase() === e.toLowerCase()))
        .filter((c): c is (typeof t.concepts)[number] => !!c && words(stripLabel(c.description ?? "", c.label)).length >= 3)
        .map((c) => `${c.label}: ${stripLabel(c.description!, c.label)}`.replace(/([^.!?])$/, "$1."));
      const model = defs.length === 2 ? defs.join(" ") : bestSentences(input.notes, st, 2, true).join(" ") || `${st}.`;
      return { type: "short" as const, topic: t.title, prompt: q, options: [], answer: 0, model };
    }),
  );
  // Two choice questions for every written one, interleaved, weak ideas first, and last paper's questions last.
  const weak = (q: { prompt: string; model: string }) => (input.weak ?? []).some((w) => overlap(`${q.prompt} ${q.model}`, w) > 0.5);
  const seen = new Set(input.avoid ?? []);
  const asked = (q: { prompt: string }) => seen.has(q.prompt);
  const byWeak = <T extends { prompt: string; model: string }>(xs: T[]) => {
    const fresh = xs.filter((x) => !asked(x));
    const again = xs.filter(asked);
    // Asked before: start from the other end, so even a short list of ideas gives a different paper.
    return [...fresh.filter(weak), ...fresh.filter((x) => !weak(x)), ...again.slice(Math.ceil(again.length / 2)), ...again.slice(0, Math.ceil(again.length / 2))];
  };
  const c = byWeak(choice);
  const sh = byWeak(short);
  const questions: TaskOut<"exam">["questions"] = [];
  while (questions.length < input.count && (c.length || sh.length)) {
    const wantShort = questions.length % 3 === 2;
    const next = wantShort ? (sh.shift() ?? c.shift()) : (c.shift() ?? sh.shift());
    if (next) questions.push(next);
  }
  if (!questions.length)
    questions.push({ type: "short", topic: input.topics[0].title, prompt: `Summarize ${input.title} in two sentences.`, options: [], answer: 0, model: sentences(input.notes)[0] ?? input.title });
  return { questions };
}

function mark(input: TaskIn<"mark">): TaskOut<"mark"> {
  return {
    results: input.items.map((it) => {
      const a = it.answer.trim();
      if (a.split(/\s+/).length < 2) return { score: 0, feedback: "No real answer given." };
      const ref = `${it.model} ${bestSentences(input.notes, `${it.prompt} ${it.model}`, 3).join(" ")}`;
      const v = judge(contentMatch(a, ref, it.prompt));
      return v === "correct"
        ? { score: 1, feedback: "The key reasoning is there." }
        : v === "partial"
          ? { score: 0.5, feedback: "Partly right, but the key reason is missing." }
          : { score: 0, feedback: "This doesn't match what your notes say." };
    }),
  };
}

/**
 * Demo mode has no model, so it can't know facts about a topic. It writes a clearly labeled study
 * scaffold (key questions to answer) so the rest of the flow still works offline.
 */
function generate(input: TaskIn<"generate">): TaskOut<"generate"> {
  const raw = input.topic
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[?.!]+$/, "");
  const topic = raw.length > 60 ? raw.slice(0, 60).replace(/\s+\S*$/, "") : raw;
  const name = titleCase(topic);
  const notes = [
    `## About these notes`,
    `Demo mode: no AI model is connected, so this is a study plan for ${name} instead of real facts. Fill it in from your textbook or class.`,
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
    add(asked ?? `${whatIs(topic)} ${topic}?`, `Write the ${asked ? "answer" : "definition"} from your textbook here. (Demo mode: connect an AI model for real answers.)`);
    add(`Why does ${topic} matter?`, "Its purpose and where it is used.");
    add(`What are the key parts of ${topic}?`, "List the main pieces and what each one does.");
    add(`What causes ${topic}?`, "The conditions or events that make it happen.");
    add(`What does ${topic} lead to?`, "Its main effects or results.");
    add(`Give an example of ${topic}.`, "A real case you can explain in your own words.");
    return { flashcards: cards };
  }
  for (const line of input.notes.split("\n")) {
    const m = line
      .replace(/^\s*[-*•>]\s*/, "")
      .replace(/\*\*|__/g, "")
      .match(/^([A-Z][^:]{1,48}):\s+(.{12,400})$/);
    if (m && !LABEL.test(m[1].trim())) {
      const { term, place } = splitPlace(m[1]);
      add(`${whatIs(term)} ${askAbout(term, input.notes)}?`, place ? `${place.charAt(0).toUpperCase()}${place.slice(1)}, ${m[2].trim()}` : m[2].trim());
    }
  }
  for (const sn of sentences(input.notes)) {
    const q = causeQuestion(sn, input.notes);
    if (q) add(q, sn);
  }
  if (!cards.length) {
    // The guide's own summary line ("These notes cover ...") is about the notes, not a fact to learn.
    for (const sn of sentences(input.notes)
      .filter((x) => x.split(/\s+/).length >= 6 && !/^(?:>\s*)?(?:\*\*in short:\*\*\s*)?these notes cover\b/i.test(x))
      .slice(0, count))
      add(`Fill in: ${sn.replace(/\b(\w{6,})\b(?!.*\b\w{6,}\b)/, "____")}`, sn);
  }
  return { flashcards: cards.length ? cards : [{ front: input.title || "Key idea", back: input.notes.slice(0, 200) }] };
}

const FILLER = /\b(um+|uh+|erm*|you know|i mean|kind of|sort of|okay so|ok so|so yeah|alright so|all right so|basically|right\?)\b[, ]*/gi;

/** A run-on stretch of speech cut into readable pieces, at a joining word where there is one. */
function breakLong(sentence: string, max = 38): string[] {
  const out: string[] = [];
  let rest = sentence.replace(/[.!?]+$/, "").split(/\s+/);
  while (rest.length > max) {
    let at = -1;
    for (let i = max; i >= 14; i--) {
      if (/^(and|but|because|which|then|while|where)$/i.test(rest[i])) {
        at = i;
        break;
      }
    }
    const cut = at > 0 ? at : max;
    out.push(`${rest.slice(0, cut).join(" ")}.`);
    rest = rest.slice(at > 0 && /^(and|but|then)$/i.test(rest[cut]) ? cut + 1 : cut);
  }
  if (rest.length) out.push(`${rest.join(" ")}.`);
  return out;
}

/** "Term: meaning" and "Term is/are meaning" lines in a text. */
function definitions(text: string): { term: string; def: string }[] {
  const out: { term: string; def: string }[] = [];
  const seen = new Set<string>();
  const add = (term: string, def: string) => {
    const key = term.toLowerCase();
    if (seen.has(key) || STOP.has(key) || LABEL.test(key)) return;
    seen.add(key);
    out.push({ term: term.charAt(0).toUpperCase() + term.slice(1), def: def.trim().replace(/^(an?|the)\s+/i, (a) => a.toLowerCase()) });
  };
  for (const raw of sentences(text)) {
    const s = raw.replace(/\*\*/g, "");
    const m = s.match(/^(?:an?\s+|the\s+)?([A-Za-z][\w'-]*(?:\s+[\w'-]+){0,5}?)\s*(?::| - | – | = | (?:is|are|means|refers to) )\s*(.{12,220})$/);
    // "The second stage is ...", "So this is ...", "The modern number is ...": words that point at something, not the name of an idea.
    const pointer =
      m &&
      /^(it|this|that|they|there|here|these|those|example|note|question|so|and|but|today|now|what|which|one|you|we)\b|\b(first|second|third|fourth|last|next|other|main|whole|same) (one|thing|stage|step|part|point|reason|type|kind)\b|\b(number|answer|thing|way|reason|idea|point|problem)$/i.test(
        m[1].trim(),
      );
    // "Clouds are carried by wind": after "is/are", a verb or a description is a statement about the thing, not what it is.
    const said =
      m &&
      / (is|are) /i.test(s.slice(m[1].length, s.length - m[2].length + 1)) &&
      /^((?!(?:speed|breed|seed|feed|need|creed|bleed)\b)\w{2,}ed|taken|given|seen|driven|blown|shown|known|drawn|grown|frozen|broken|chosen|written|eaten|hidden|fallen|risen|spoken|stolen|woken|proven|also|often|usually|very|not|always|never|still|then|just|really|so|too|more|less|most|able|important|found|made|held|kept|built|being|getting|moving|carried|in|on|at|by|from|with|over|under|up|down|out|like|about|around|part|one of)\b/i.test(
        m[2].trim(),
      );
    // Five or six words name an idea only with its place split off ("Light reactions in thylakoid membrane").
    const split = m ? splitPlace(m[1]) : { term: "", place: "" };
    const long = !!m && m[1].trim().split(/\s+/).length > 4;
    const written = !!m && /^\s*(?::|-|–|=)/.test(s.slice(s.indexOf(m[1]) + m[1].length));
    if (m && !pointer && !said && split.term.split(/\s+/).length <= 4 && (!long || (written && !!split.place))) {
      const { term, place } = split;
      add(term, place ? `${place.charAt(0).toUpperCase()}${place.slice(1)}, ${/^[A-Z0-9]{2}/.test(m[2]) ? m[2] : m[2].charAt(0).toLowerCase() + m[2].slice(1)}` : m[2]);
    }
    // Said rather than written: "the krebs cycle also called the citric acid cycle", "an enzyme called ATP synthase",
    // "... and that process is called chemiosmosis".
    const also = s.match(new RegExp(`\\b(?:the\\s+)?([a-z][\\w-]*(?:\\s+[\\w-]+){0,2})\\s+also\\s+(?:called|known as)\\s+(?:the\\s+)?([a-z][\\w-]*(?:\\s+[\\w-]+){0,2}?)${NAME_END}`, "i"));
    if (also) add(also[2], `Another name for the ${also[1].toLowerCase()}.`);
    const called = s.match(new RegExp(`\\b(an?|the)\\s+([a-z][\\w-]*(?:\\s+[a-z][\\w-]*)?)\\s+called\\s+(?:the\\s+)?([A-Za-z][\\w-]*(?:\\s+[\\w-]+){0,2}?)${NAME_END}(.*)$`, "i"));
    if (called && !/^also$/i.test(called[2].split(/\s+/).at(-1) ?? "")) {
      const rest = called[4]
        .replace(/^[\s,]*(and|which|that|so)?\s*/i, "")
        .replace(/\s+and\s+(that|this)\b.*$/i, "")
        .replace(/[.!?]+$/, "");
      // "ATP adenosine triphosphate": the short name, with the long one in brackets.
      const name = called[3].replace(/^([A-Z0-9]{2,})\s+([a-z][a-z-]*(?:\s+[a-z-]+)+)$/, "$1 ($2)");
      add(name, `${called[1].toLowerCase()} ${called[2].toLowerCase()}${rest.split(/\s+/).length >= 3 ? `: ${rest}` : ""}.`);
    }
    const named = s.match(
      new RegExp(`^(.{12,200}?)\\s+(?:and\\s+)?(?:that|this)(?:\\s+(?:process|stage|step|reaction|part))?\\s+is\\s+called\\s+(?:the\\s+)?([a-z][\\w-]*(?:\\s+[a-z][\\w-]*){0,2}?)${NAME_END}`, "i"),
    );
    if (named) add(named[2], `${named[1].replace(/\s+(and|so)$/i, "")}.`);
  }
  return out;
}

/** Where a name said aloud ends: at the next joining word or punctuation. */
const NAME_END = String.raw`(?=\s+(?:and|which|that|it|it's|so|is|because|you|but|then)\b|[.,;:!?]|$)`;

/** The thing a speaker moves on to: "the second stage is the krebs cycle also called ..." gives "Krebs cycle". */
function signpost(s: string): string | null {
  // "What happens without oxygen then ...": a turn to a new case.
  const turn = s.match(/^what happens (without|when|if|after|before|during)\s+((?:\S+\s+){0,2}?\S+?)\s+(?:then|the|it|is)\b/i);
  if (turn) return `${turn[1].charAt(0).toUpperCase()}${turn[1].slice(1).toLowerCase()} ${turn[2]}`;
  const m = s.match(/\b(?:first|second|third|fourth|fifth|next|last|final)\s+(?:one|stage|step|part|phase)\s+(?:is|are)\s+(?:the\s+|an?\s+)?(.+)/i);
  if (!m) return null;
  const out: string[] = [];
  for (const w of m[1].split(/\s+/)) {
    const c = w.replace(/[.,;:!?]+$/, "");
    if (
      /^(which|that|and|also|where|who|is|are|was|happens?|it|its|so|because|this|in|on|at|with|gets?|does|doesn't|you|we|called|has|have|of|to)$/i.test(c) ||
      out.at(-1)?.toLowerCase() === c.toLowerCase() ||
      out.length >= 4
    )
      break;
    out.push(c);
    if (c !== w) break;
  }
  return out.length ? out.join(" ").replace(/^./, (a) => a.toUpperCase()) : null;
}

/**
 * Demo notes: no model, so nothing is rewritten. The source is tidied (filler dropped, sentences as bullets,
 * its own headings kept, otherwise a heading every few sentences) and its definitions become terms and questions.
 */
function notes(input: TaskIn<"notes">): TaskOut<"notes"> {
  // Bold and italics marks from pasted markdown would split terms ("**In short:**"); the notes add their own.
  const src = input.source.replace(/\r/g, "").replace(/\*\*|__/g, "");
  // Speech has no full stops: the places a speaker restarts ("okay so", "alright") stand in for them.
  const text =
    input.kind === "transcript"
      ? src
          .replace(/\s+\b(okay so|ok so|alright so|all right so|alright|all right|so um|um so|and um|and then|okay|so)\b\s+/gi, ". ")
          .replace(FILLER, "")
          .replace(/\s{2,}/g, " ")
          .split(/(?<=[.!?])\s+/)
          // Greetings and class logistics aren't notes.
          .filter(
            (x) =>
              x.split(/\s+/).length >= 4 && !/\b(good (morning|afternoon|evening)|let'?s get started|homework|midterm|any questions|does that make sense|next week|last time we|see you)\b/i.test(x),
          )
          .flatMap((x) => breakLong(x))
          .join(" ")
          .replace(/(^|[.!?]\s+)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase())
      : src;
  const firstSentence = sentences(text).find((x) => x.split(/\s+/).length >= 5) ?? "";
  if (input.part?.n === 0) return { title: input.title || "My notes", subject: "General", guide: firstSentence };
  if (input.want === "terms") {
    const found = definitions(text).slice(0, 10);
    return { title: "", subject: "", guide: found.length ? `## Key terms\n${found.map((t) => `- **${t.term}**: ${t.def.charAt(0).toUpperCase() + t.def.slice(1)}`).join("\n")}` : "" };
  }
  const isHeading = (l: string) => /^#+\s/.test(l) || (l.length <= 60 && l.split(/\s+/).length <= 8 && !/[.!?,;:]$/.test(l) && !/^[-*•\d]/.test(l) && /^[A-Z0-9]/.test(l));
  const sections: { heading: string; lines: string[] }[] = [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const structured = lines.filter(isHeading).length >= 2 && lines.length >= 4;
  if (structured) {
    for (const l of lines) {
      if (isHeading(l)) sections.push({ heading: l.replace(/^#+\s*/, ""), lines: [] });
      else {
        if (!sections.length) sections.push({ heading: "", lines: [] });
        sections[sections.length - 1].lines.push(...sentences(l));
      }
    }
  } else {
    // No structure to keep: short notes stay one section; long ones get a new section every few sentences,
    // named after the terms it defines.
    const first = lines[0] && isHeading(lines[0]) ? lines[0].replace(/^#+\s*/, "") : "";
    const rest = first ? text.slice(text.indexOf(lines[0]) + lines[0].length) : text;
    // Notes written in blocks with a blank line between them are already in sections: each is named after the first term it defines.
    const blocks = rest
      .split(/\n\s*\n/)
      .map((b) => b.trim())
      .filter((b) => b.split(/\s+/).length >= 3);
    if (blocks.length >= 2 && blocks.length <= 10) {
      for (const b of blocks) {
        // "In short: ..." names its own block.
        const label = b.match(/^([A-Za-z][\w.]*(?:\s+\w+){0,2})\s*:\s+/);
        if (label && LABEL.test(label[1])) {
          sections.push({ heading: label[1].charAt(0).toUpperCase() + label[1].slice(1).toLowerCase(), lines: sentences(b.slice(label[0].length)).filter((x) => x.split(/\s+/).length >= 2) });
          continue;
        }
        // A bulleted list of equal ideas ("- Evaporation: ...", "- Condensation: ...") is named after them all;
        // otherwise the block is about its first term, and the rest are details of it.
        const named = definitions(b).map((d) => d.term);
        const rows = b.split("\n").filter((l) => l.trim());
        const parallel = rows.length >= 2 && rows.every((l) => /^\s*[-*•]\s+/.test(l) && definitions(l).length > 0);
        const low = (t: string) => (/^[A-Z0-9]{2,}/.test(t) ? t : t.charAt(0).toLowerCase() + t.slice(1));
        const heading = !parallel || named.length < 2 ? named[0] : named.length >= 3 ? `${named[0]}, ${low(named[1])} and more` : `${named[0]} and ${low(named[1])}`;
        sections.push({ heading: heading ?? subjectOf(b), lines: sentences(b).filter((x) => x.split(/\s+/).length >= 2) });
      }
    } else {
      const sents = sentences(rest).filter((x) => x.split(/\s+/).length >= 3);
      // A talk that says where it is going ("the first stage is ...", "the second stage is ...") is cut there.
      const posts = sents.map(signpost);
      const at = posts.flatMap((p, i) => (p ? [i] : []));
      const starts = at.length >= 2 ? (at[0] > 0 ? [0, ...at] : at) : [];
      starts.forEach((st, k) => {
        const chunk = sents.slice(st, starts[k + 1] ?? sents.length);
        sections.push({ heading: posts[st] ?? definitions(chunk.join("\n"))[0]?.term ?? (first || "Introduction"), lines: chunk });
      });
      const per = sents.length <= 12 ? sents.length || 1 : Math.ceil(sents.length / Math.min(6, Math.ceil(sents.length / 6)));
      for (let i = starts.length ? sents.length : 0; i < sents.length; i += per) {
        const chunk = sents.slice(i, i + per);
        const named = definitions(chunk.join("\n"))
          .slice(0, 2)
          .map((d) => d.term);
        sections.push({ heading: sents.length <= per ? first || input.title || "Notes" : named.length ? named.join(" and ") : `Part ${sections.length + 1}`, lines: chunk });
      }
    }
  }
  // The headings (and the title line) name sections, not ideas.
  const terms = definitions(lines.filter((l) => !isHeading(l)).join("\n")).slice(0, 12);
  const bold = (line: string) => {
    const t = terms.find((x) => line.toLowerCase().startsWith(x.term.toLowerCase()));
    if (!t) return line;
    // Shorthand between a term and its meaning ("Chlorophyll = green pigment", "Osmosis - water moves") reads as a colon.
    const rest = line.slice(t.term.length).replace(/^\s*(?:=|-|–|—|:)\s*/, (sep) => (sep.trim() ? ": " : sep));
    return `**${line.slice(0, t.term.length)}**${rest}`;
  };
  const end = (l: string) => (/[.!?:]$/.test(l) ? l : `${l}.`);
  const body = sections
    .filter((s) => s.lines.length)
    .map((s) => `${s.heading ? `## ${s.heading}\n` : ""}${s.lines.map((l) => `- ${bold(end(l.charAt(0).toUpperCase() + l.slice(1)))}`).join("\n")}`)
    .join("\n\n");
  // The key terms are flashcards already; the questions are about what leads to what.
  const checks: string[] = [];
  for (const sn of sentences(text)) {
    if (checks.length >= 6) break;
    const q = causeQuestion(sn, text);
    if (q) checks.push(`Q: ${q}\nA: ${end(sn)}`);
  }
  // Notes with their own headings are summed up by those headings, so the line names every part, not just the defined terms.
  const named = structured
    ? sections
        .filter((s) => s.lines.length)
        .map((s) => s.heading)
        .filter((h): h is string => !!h && !/^Part \d+$/.test(h) && h !== input.title)
    : [];
  const lower = (t: string) => (/^[A-Z0-9]{2,}\b/.test(t) ? t.replace(/\s*\(.*\)$/, "") : t.replace(/^\w/, (c) => c.toLowerCase()));
  const guide = [
    named.length > terms.length && named.length >= 3
      ? `> **In short:** These notes cover ${listOf(named.length <= 5 ? named.map(lower) : [...named.slice(0, 4).map(lower), `${named.length - 4} more topics`])}.`
      : terms.length >= 3
        ? `> **In short:** These notes cover ${listOf([...terms.slice(0, 6).map((t) => (/^[A-Z0-9]{2,}\b/.test(t.term) ? t.term.replace(/\s*\(.*\)$/, "") : t.term.replace(/^\w/, (c) => c.toLowerCase()))), ...(terms.length > 6 ? ["more"] : [])])}.`
        : firstSentence
          ? `> **In short:** ${end(firstSentence)}`
          : "",
    body,
    terms.length ? `## Key terms\n${terms.map((t) => `- **${t.term}**: ${t.def.charAt(0).toUpperCase() + t.def.slice(1)}`).join("\n")}` : "",
    checks.length ? `## Check yourself\n${checks.join("\n\n")}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  // The notes' own first line, when it reads as a heading, is their title.
  const heading = lines[0] && isHeading(lines[0]) ? lines[0].replace(/^#+\s*/, "") : structured ? lines.find(isHeading)?.replace(/^#+\s*/, "") : undefined;
  // Failing that, the pair of subject words the text keeps coming back to ("cellular respiration").
  const pairs = new Map<string, number>();
  const tokens = src.toLowerCase().match(/[a-z]+/g) ?? [];
  for (let i = 0; i + 1 < tokens.length; i++) if (!everyday(tokens[i]) && !everyday(tokens[i + 1])) pairs.set(`${tokens[i]} ${tokens[i + 1]}`, (pairs.get(`${tokens[i]} ${tokens[i + 1]}`) ?? 0) + 1);
  // Of the pairs said more than once, the one said first: a talk names its subject early.
  const top = [...pairs.entries()].find(([, n]) => n >= 2)?.[0];
  return { title: input.title || heading || (top ? titleCase(top) : terms[0]?.term) || "My notes", subject: "General", guide };
}

/** Demo quiz: match a meaning to its term, then fill the missing word in a line from the notes. */
function quiz(input: TaskIn<"quiz">): TaskOut<"quiz"> {
  const count = input.count ?? 8;
  const avoid = new Set((input.avoid ?? []).map((a) => a.trim().toLowerCase()));
  const defs = definitions(input.notes);
  const out: TaskOut<"quiz">["questions"] = [];
  const add = (question: string, right: string, wrong: string[], why: string) => {
    const others = [...new Set(wrong.filter((w) => w.toLowerCase() !== right.toLowerCase()))].slice(0, 3);
    if (!others.length || out.length >= count || avoid.has(question.toLowerCase()) || out.some((q) => q.question === question)) return;
    const at = (out.length * 3 + right.length) % (others.length + 1);
    const options = [...others];
    options.splice(at, 0, right);
    out.push({ question, options, answer: at, why });
  };
  defs.forEach((d, i) =>
    add(
      `Which term means “${maskTerm(d.def.replace(/[.!?]+$/, ""), d.term)}”?`,
      d.term,
      [...defs.slice(i + 1), ...defs.slice(0, i)].map((x) => x.term),
      `${d.term}: ${d.def}`,
    ),
  );
  // Then a missing word: only in a sentence short enough to read at a glance, and only a subject word
  // (one the notes use more than once), with other subject words as the wrong answers.
  const uses = new Map<string, number>();
  for (const w of words(input.notes)) if (!everyday(w)) uses.set(w, (uses.get(w) ?? 0) + 1);
  // Not number words: "around ____ to thirty two" is a guess, not a question.
  const subject = [...uses.entries()]
    .filter(([w, n]) => n >= 2 && !/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\w+teen|\w+ty|hundred|thousand|million)$/.test(w))
    .map(([w]) => w);
  for (const sn of sentences(input.notes)) {
    if (out.length >= count || subject.length < 3) break;
    const len = sn.split(/\s+/).length;
    const w = (sn.match(/[A-Za-z]{6,}/g) ?? []).find((x) => subject.includes(x.toLowerCase()));
    // Not a heading, not the overview line that only lists what the notes cover, and not a word said twice in it.
    if (w && sn.toLowerCase().split(w.toLowerCase()).length > 2) continue;
    // Nor a summary line, which names every term and so gives the gap away.
    if (!w || len < 6 || len > 28 || !/[.!?]$/.test(sn) || /^(>\s*)?(\*\*)?(these notes cover|in short|in summary|summary|overall)\b/i.test(sn) || /^[^:]{1,40}:\s/.test(sn)) continue;
    const at = subject.indexOf(w.toLowerCase());
    // Options read alike: each starts with a capital, so the right one doesn't stand out by its case.
    const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
    add(`Fill the gap: "${sn.replace(w, "____")}"`, cap(w), [...subject.slice(at + 1), ...subject.slice(0, Math.max(0, at))].map(cap), sn);
  }
  if (!out.length) out.push({ question: `What are these notes about?`, options: [input.title || "This topic", "Something else"], answer: 0, why: sentences(input.notes)[0] ?? "" });
  return { questions: out };
}

/**
 * "X causes Y." as "What does X cause?". Only when X is a plain thing: "The mitochondrion is the organelle
 * that produces ATP" has a clause for a subject and would come out as nonsense.
 */
/** "What does heat cause?", in sentence case (proper names keep their capital), or null when the subject isn't a plain thing. */
function causeQuestion(sn: string, notes?: string): string | null {
  const m = sn.match(/^(.{3,60}?)\s+(causes|leads to|produces|increases|decreases|requires)\s+(.{3,80})$/i);
  if (!m) return null;
  const subject = m[1].replace(/^the\s+/i, "").trim();
  if (/[,;]|\b(is|are|was|were|be|been|that|which|who|when|where|because|if|causes|leads|produces|increases|decreases|requires)\b/i.test(subject) || subject.split(/\s+/).length > 5) return null;
  return `What does ${inSentence(subject, notes)} ${m[2].toLowerCase().replace(/^(\w+?)s\b/, "$1")}?`;
}

export async function runMock<T extends Task>(task: T, input: TaskIn<T>): Promise<TaskOut<T>> {
  const fns: Record<Task, (i: never) => unknown> = {
    notes,
    quiz,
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
    recap,
    transcribe: () => {
      throw new Error("Reading handwriting needs the Gemini AI key. Ask the site owner to add GEMINI_API_KEY.");
    },
  };
  return fns[task](input as never) as TaskOut<T>;
}

/** Verbs that end a sentence's subject: "The nucleus | stores ...", "Active transport | moves ...". */
const SUBJECT_END =
  /^(is|are|was|were|has|have|had|can|could|will|would|may|must|do|does|stores?|carr(?:y|ies)|contains?|moves?|makes?|modif(?:y|ies)|controls?|produces?|comes?|uses?|turns?|breaks?|reads?|links?|requires?|includes?|forms?|helps?|takes?|gives?|happens?|occurs?|means?|allows?|causes?|creates?|keeps?|holds?|sends?|leads?|builds?|lets?|works?|acts?|protects?|surrounds?|connects?|changes?|becomes?|releases?|absorbs?|converts?|transports?|regulates?|sorts?|packages?|digests?)$/i;

const ALWAYS_VERB = /^(is|are|was|were|has|have|had|can|could|will|would|may|must|do|does)$/i;

/**
 * Name a block of notes after what its first sentence is about: the words before its verb.
 * "The nucleus stores the cell's DNA" is about "The nucleus", not "The nucleus stores".
 */
export function subjectOf(block: string): string {
  const words = block
    .replace(/^\s*[-*•>]\s*/, "")
    .replace(/\*\*|__/g, "")
    .split(/\s+/);
  const clean = (w: string) => w.replace(/[^A-Za-z]/g, "");
  const stop = words.slice(0, 6).findIndex((w, i) => {
    const v = clean(w);
    if (i === 0 || !SUBJECT_END.test(v)) return false;
    // "transport", "form", "release" are nouns too: a bare one is a verb only after a plural ("Ribosomes form").
    return ALWAYS_VERB.test(v) || /s$/i.test(v) || /s$/i.test(clean(words[i - 1]));
  });
  const picked = stop > 0 ? words.slice(0, stop) : words.slice(0, 3);
  const text = picked.join(" ").replace(/[:.,;]+$/, "");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
