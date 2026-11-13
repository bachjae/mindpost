// Offline fallback "AI" used when no GEMINI_API_KEY is set (local dev, tests, demo).
// Heuristic, deterministic, and grounded only in the notes.
import type { Task, TaskIn, TaskOut } from "./schemas";
import { glyphFor } from "../art/match";
import { LINK_TYPES, whyQuestion, type LinkType, type QuestionDepth } from "../types";
import { guessTitle, isAdminLine, isCourseHeading, isJunkLabel, splitSections, studyText } from "../notes";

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
  return s.replace(/(^|[\s-])(\w)/g, (_, pre: string, c: string) => pre + c.toUpperCase());
}

type RawLink = TaskOut<"extract">["maps"][number]["links"][number];

/** Words that look frequent but are never ideas on their own. */
const NOT_IDEAS = new Set(
  "happens happen makes make called calls call means mean without within across around example examples thing things something way ways lot lots kind type types part parts stage stages step steps form forms number numbers amount time times case cases result results process processes important main different another really usually often always never today notes note class lecture chapter homework problems problem read due about first second third next then finally also however because since when while which these those there their them they this that with from into onto over under between through during before after above below more most less many much some each every other such same both only very just like still even once here where what who whom whose have has had been being were was are does did done can could would should may might will must turn turns turned keep keeps going goes move moves moved drop drops sits sit builds build uses use used using switch switches combines combine loads load pump pumps enter enters split needs need needed".split(
    " ",
  ),
);

function cleanTerm(term: string): string {
  return term
    .trim()
    .replace(/\([^)]*\)/g, " ")
    .replace(/^(the|a|an|one|two|three|each|every|this|that|these|those|its|their|in|on|at|as|so|and|but|when|while|without|with)\s+/i, "")
    .replace(/[^\w\s'-]/g, "")
    .replace(/(\s+\w+ly)+$/i, "") // "Groundwater slowly"
    .replace(/\s+/g, " ")
    .trim();
}

function okTerm(t: string): boolean {
  const ws = t.toLowerCase().split(" ");
  if (t.length < 3 || ws.length > 4 || isJunkLabel(t)) return false;
  if (ws.every((w) => STOP.has(w) || NOT_IDEAS.has(w) || /^\d/.test(w))) return false;
  return !STOP.has(ws[0]) && !STOP.has(ws[ws.length - 1]) && !NOT_IDEAS.has(ws[ws.length - 1]);
}

const SUBJECT_VERB =
  /^((?:the|a|an)\s+)?([A-Za-z][\w'-]*(?:\s+[A-Za-z][\w'-]*){0,3}?)(?:\s*\([^)]*\))?\s+(?:is|are|was|were|means|happens|occurs|sits|uses|makes|produces|releases|causes|converts|turns|builds|forms|needs|requires|contains|consists|provides|increases|decreases|falls|rises|stores|carries|absorbs|regenerates|switch(?:es)?|flows?|moves?|soaks?|drives?)\b/i;

/** Demo ideas for one section: defined terms first, then sentence subjects, then repeated noun phrases. */
function findConcepts(text: string, max = 10, topic = ""): { label: string; description: string; sourceQuote: string }[] {
  const sents = sentences(text).filter((s) => !isAdminLine(s) && !isCourseHeading(s));
  const score = new Map<string, number>();
  const first = new Map<string, string>();
  const shown = new Map<string, string>();
  const add = (raw: string, s: string, weight: number) => {
    const t = cleanTerm(raw);
    if (!okTerm(t)) return;
    const key = t.toLowerCase().replace(/s$/, "");
    score.set(key, (score.get(key) ?? 0) + weight);
    if (!shown.has(key)) shown.set(key, t);
    if (!first.has(key) || weight >= 3) first.set(key, first.get(key) && weight < 3 ? first.get(key)! : s);
  };
  const lower = text.toLowerCase();
  for (const s of sents) {
    const def = s.match(/^([A-Za-z][\w\s'()-]{2,40}?)\s*(?::| - | – | — )\s*\S/);
    if (def) add(def[1], s, 4);
    const subj = s.match(SUBJECT_VERB);
    if (subj) add(subj[2], s, 2.5);
    // Capitalised phrases that are not just the first word of a sentence.
    for (const m of s.slice(1).matchAll(/\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,2})\b/g)) add(m[1], s, 1);
    // Noun phrases after "the/a/of/into…" that come back elsewhere in the notes.
    for (const m of s.matchAll(/\b(?:the|a|an|of|into|onto|called|by|to form|to make)\s+([a-z][a-z-]{3,}(?:\s+[a-z][a-z-]{3,})?)\b/g)) {
      const phrase = m[1];
      const count = lower.split(phrase).length - 1;
      if (count >= 2) add(phrase, s, 0.75);
      else if (phrase.includes(" ")) {
        const head = phrase.split(" ")[1];
        if (lower.split(head).length - 1 >= 3) add(head, s, 0.4);
      }
    }
  }
  const ranked = [...score.entries()].sort((a, b) => b[1] - a[1]);
  const topicWords = topic.toLowerCase().split(/\s+/).filter(Boolean);
  const chosen: string[] = [];
  for (const [key, w] of ranked) {
    if (w < 1) break;
    // A lone word from the title ("Basics", "Cycle" in "Water Cycle") is the topic, not an idea.
    if (!key.includes(" ") && topicWords.length > 1 && topicWords.some((t) => t.replace(/s$/, "") === key)) continue;
    // The full phrase wins: "krebs cycle" replaces "cycle" or "krebs".
    const shorter = chosen.findIndex((c) => key.split(" ").includes(c));
    if (shorter >= 0) {
      chosen[shorter] = key;
      continue;
    }
    if (chosen.some((c) => c.split(" ").includes(key) || c.includes(key) || key.includes(c))) continue;
    if (chosen.length < max) chosen.push(key);
  }
  // Keep the order the ideas appear in the notes: it reads like the notes do.
  chosen.sort((a, b) => lower.indexOf(a) - lower.indexOf(b));
  return chosen.map((key) => {
    const s = first.get(key) ?? "";
    const label = shown.get(key) ?? key;
    return { label: label[0].toUpperCase() + label.slice(1), description: s.length > 180 ? s.slice(0, 177) + "..." : s, sourceQuote: quote(s) };
  });
}

function extract(input: TaskIn<"extract">): TaskOut<"extract"> {
  const text = studyText(input.notes) || input.notes;
  const sections = splitSections(text, 2600, 3600).slice(0, 8);
  const maps: TaskOut<"extract">["maps"] = [];
  const topic = input.title || guessTitle(input.notes);
  for (const section of sections) {
    const concepts = findConcepts(section, sections.length > 1 ? 9 : 10, topic);
    if (concepts.length < 2) continue;
    const heading = section.split("\n")[0].trim().replace(/[:#]+/g, "").trim();
    const title = heading.length <= 50 && !/[.!?]$/.test(heading) && !isJunkLabel(heading) && heading.split(/\s+/).length <= 6 ? heading : `${concepts[0].label} & more`;
    maps.push({ title, concepts, links: guessLinks(concepts, sentences(section)) });
  }
  if (!maps.length) {
    const sents = sentences(text);
    maps.push({
      title: topic || "Key ideas",
      concepts: [
        { label: "Main idea", description: sents[0] ?? "", sourceQuote: quote(sents[0] ?? "") },
        { label: "Details", description: sents[1] ?? "", sourceQuote: quote(sents[1] ?? "") },
      ],
      links: [],
    });
  }
  if (maps.length === 1) maps[0].title = topic || "Key ideas";
  return { title: topic || maps[0].concepts[0]?.label || "My notes", subject: "General", maps };
}

/** Guess the relationship from the words between (or around) the two ideas. */
function guessType(sentence: string): LinkType {
  const t = sentence.toLowerCase();
  if (/\b(opposite|unlike|whereas|in contrast)\b/.test(t)) return "opposite_of";
  if (/\b(example|such as|for instance)\b/.test(t)) return "example_of";
  if (/\b(type of|kind of|form of)\b/.test(t)) return "is_a";
  if (/\b(part of|inside|contains?|made of|consists?|happens in|sits in|stage of)\b/.test(t)) return "is_part_of";
  if (/\b(decrease|decreases|decreasing|lowers?|reduces?)\b/.test(t)) return "decreases";
  if (/\b(increase|increases|increasing|raises?)\b/.test(t)) return "increases";
  if (/\b(need|needs|require|requires|depend|depends|uses|use)\b/.test(t)) return "requires";
  if (/\b(produce|produces|release|releases|forms?|makes?|creates?|builds?|regenerates?|to form)\b/.test(t)) return "produces";
  if (/\b(cause|causes|heat|heats|drive|drives|turn|turns)\b/.test(t)) return "causes";
  if (/\b(used for|used to)\b/.test(t)) return "used_for";
  if (/\b(similar|like)\b/.test(t)) return "similar_to";
  return "leads_to";
}

/**
 * Demo links: two ideas are linked when one sentence of the notes mentions both. The idea named
 * first is the "from" (true for plain active sentences), and that sentence is the reason.
 */
function guessLinks(concepts: { label: string; description: string }[], sents: string[]): RawLink[] {
  const out: RawLink[] = [];
  const has = (a: string, b: string) => out.some((l) => (l.from === a && l.to === b) || (l.from === b && l.to === a));
  const degree = (a: string) => out.filter((l) => l.from === a || l.to === a).length;
  const at = (s: string, label: string) => {
    const head = label.toLowerCase().replace(/s$/, "");
    return s.toLowerCase().indexOf(head);
  };
  const limit = Math.min(24, Math.ceil(concepts.length * 1.3));
  // Two passes: first give every idea a link, then add a few more.
  for (const maxDegree of [1, 3]) {
    for (const s of sents) {
      if (s.split(/\s+/).length < 4) continue;
      const here = concepts.map((c) => ({ c, i: at(s, c.label) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
      for (let k = 0; k + 1 < here.length; k++) {
        const a = here[k];
        const b = here[k + 1];
        if (out.length >= limit) return out;
        if (a.c === b.c || has(a.c.label, b.c.label)) continue;
        if (degree(a.c.label) >= maxDegree && degree(b.c.label) >= maxDegree) continue;
        const between = s.slice(a.i + a.c.label.length, b.i);
        if (between.length < 2 || /^[\s,]*(and|or|,)\s*$/i.test(between)) continue; // just a list: "NADH and FADH2"
        out.push({ from: a.c.label, to: b.c.label, type: guessType(between.trim().split(/\s+/).length >= 1 ? between : s), why: s.length > 200 ? s.slice(0, 197) + "..." : s });
      }
    }
  }
  return out;
}

function verb(type: string) {
  return LINK_TYPES.find((t) => t.id === type)?.verb ?? type;
}

const CAUSAL = new Set<LinkType>(["causes", "leads_to", "produces", "requires"]);
const TREND = new Set<LinkType>(["increases", "decreases"]);

function question(input: TaskIn<"question">): TaskOut<"question"> {
  const { source, target, type } = input.link;
  const a = source.label;
  const b = target.label;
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
  if (ans.split(/\s+/).length < 2 || /^(i\s*don'?t\s*know|idk|no idea|not sure|\?+)/i.test(ans)) {
    return { ...base, verdict: "low_effort", feedback: "Give it a real try, even a rough guess helps me help you.", followUp: input.question };
  }
  const reference =
    input.mode === "myth" && input.myth
      ? `${input.myth.correction}`
      : `${input.link?.reason ?? ""} ${input.link?.explanation ?? ""} ${input.link?.source.description ?? ""} ${input.link?.target.description ?? ""}`;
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
      if (overlap(a.description ?? "", b.label) > 0) links.push({ source: a.id, target: b.id, type: guessType(a.description ?? ""), why: a.description ?? "" });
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
  const why = (q: string) => bestSentences(input.notes, q, 1)[0] ?? "";

  // Graph: supply and demand, or "as X increases, Y decreases".
  if (!focus) {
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
  if (!focus) {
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
  if (!focus && /\bacross\b.*\b(period|row)\b|\bdown\b.*\b(group|column)\b/.test(notesLower)) {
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
  const eq = !focus && input.notes.match(/([A-Za-z][\w ]{1,30}?)\s*=\s*([A-Za-z][\w ]{1,30}?(?:\s*\+\s*[A-Za-z][\w ]{1,30}?)+)\s*(?:[.\n]|$)/);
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

  const kind: TaskOut<"diagram">["kind"] = focus
    ? "cause_effect"
    : /\bcycle\b|\brepeats?\b|\bloop\b/.test(notesLower)
      ? "cycle"
      : /\b(1[0-9]{3}|20[0-9]{2})\b|\bcentury\b/.test(notesLower)
        ? "timeline"
        : /\b(first|then|next|finally|step)\b/.test(notesLower)
          ? "process"
          : edges.length
            ? "cause_effect"
            : "process";
  const ordered = kind === "cycle" || kind === "process" || kind === "timeline" ? [...concepts].sort((a, b) => pos(a.label) - pos(b.label)) : concepts;
  const items = ordered.map(item);
  if (kind === "timeline") {
    for (const it of items) it.when = (it.detail.match(/\b(1[0-9]{3}|20[0-9]{2})\b/) ?? [""])[0] || "Then";
  }
  const names = new Set(items.map((i) => i.label));
  const firstSentence = sentences(input.notes)[0] ?? input.title;
  return {
    ...blank,
    kind,
    title: focus || input.title,
    caption: focus ? `${focus}. Follow the arrows to see how one idea leads to the next.` : `The big picture: ${firstSentence}`,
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
    outro: "That's the whole picture. Now let's see if you can explain these links yourself.",
  };
}

/** Demo tidy-up: no AI, just filler words out and sentences on their own lines. */
function tidyTranscript(t: string): string {
  const clean = t
    .replace(/\b(um+|uh+|erm+|you know|i mean|kind of like|sort of like)\b[,]?\s*/gi, "")
    .replace(/\b(\w+)(\s+\1\b)+/gi, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return clean
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => x[0].toUpperCase() + x.slice(1))
    .join("\n");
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
    tidy: (i: TaskIn<"tidy">) => ({ notes: tidyTranscript(i.transcript) }),
    transcribe: () => {
      throw new Error("Reading photos needs Lin's full brain. Turn on the free on-device AI in Settings, then try again.");
    },
  };
  return fns[task](input as never) as TaskOut<T>;
}
