import { dropFiller } from "../json";
// Talk on a small on-device model (Gemma 4 E2B, Qwen 3 1.7B). Small models do far better with short,
// concrete steps than with the long server prompt and its nested JSON, so Guide me works in two steps:
// 1. judge the answer (a flat JSON: right / wrong / missing / reached), 2. write the reply as plain text.
// Only the note sentences that matter are sent, and the rules (never reveal early, what counts as an
// attempt) are enforced here in code.
import type { TaskIn, TaskOut } from "../schemas";
import { extractJson } from "../json";

type Gen = (system: string, user: string, maxTokens: number, temperature: number) => Promise<string>;

// Small words, and verbs that carry no idea of their own ("make", "use"), don't count as matching.
const STOP = new Set("a an the and or but of to in on at by for with from is are was were be it its this that these those as into how why what does do did can make makes made use uses used turn turns get gets cannot new own called".split(" "));
const wordsOf = (t: string) => (t.toLowerCase().match(/[a-z][a-z0-9'-]+/g) ?? []).filter((w) => !STOP.has(w) && w.length > 2).map((w) => w.replace(/(ing|ed|es|s)$/, ""));

/** The note sentences most related to the question (and to what was said), in note order. */
export function relevantFacts(notes: string, query: string, k = 6): string[] {
  const q = new Set(wordsOf(query));
  const sents = notes
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/^[-*•\d.)\s]+/, ""))
    .filter((s) => s.split(/\s+/).length >= 4);
  const scored = sents.map((s, i) => ({ s, i, score: wordsOf(s).filter((w) => q.has(w)).length }));
  const top = scored.filter((x) => x.score > 0).sort((a, b) => b.score - a.score || a.i - b.i).slice(0, k);
  return (top.length ? top : scored.slice(0, k)).sort((a, b) => a.i - b.i).map((x) => x.s);
}

const isLowEffort = (t: string) => /^(i\s*(don'?t|do not)\s*know|idk|dunno|no idea|not sure|\?+|pass|skip|nothing|just tell me|tell me)[.!?\s]*$/i.test(t.trim()) || t.trim().length < 3;

/** Plain-text reply from a small model: drop quotes, labels and anything after the first blank line. */
export function cleanReply(text: string): string {
  let t = text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  t = t.replace(/^```[a-z]*\s*|\s*```$/g, "").trim();
  t = t.replace(/^(tutor|reply|answer|assistant)\s*:\s*/i, "").trim();
  t = t.split(/\n\s*\n/)[0].trim();
  if (/^"[\s\S]*"$/.test(t)) t = t.slice(1, -1).trim();
  return dropFiller(t);
}

interface Judgement {
  right: string;
  wrong: string;
  missing: string;
  reached: boolean;
}

/** Step 1: what in the answer is right, wrong and still missing. Flat JSON; anything unreadable counts as nothing. */
export function readJudgement(text: string): Judgement {
  let v: Record<string, unknown> = {};
  try {
    const j = extractJson(text);
    if (j && typeof j === "object" && !Array.isArray(j)) v = j as Record<string, unknown>;
  } catch {
    /* fall through with nothing judged */
  }
  const str = (x: unknown) => (Array.isArray(x) ? x.join("; ") : typeof x === "string" ? x : "").trim();
  const none = (s: string) => (/^(none|n\/a|nothing|-|null)\.?$/i.test(s) ? "" : s);
  return {
    right: none(str(v.right)),
    wrong: none(str(v.wrong)),
    missing: none(str(v.missing)),
    reached: v.reached === true || String(v.reached).toLowerCase() === "true",
  };
}

export async function localChat(input: TaskIn<"chat">, gen: Gen): Promise<TaskOut<"chat">> {
  const msgs = input.messages;
  const last = msgs[msgs.length - 1]?.text ?? "";
  const guide = input.mode === "guide";
  const goal = (guide ? input.goal : "") || last;
  const isNew = goal.trim().toLowerCase() === last.trim().toLowerCase();
  const lazy = !isNew && isLowEffort(last);
  const facts = relevantFacts(input.notes, `${goal} ${last}`);
  const factList = facts.map((f, i) => `${i + 1}. ${f}`).join("\n");
  const voice = `You are a patient, friendly tutor talking to the student. Speak to them as "you". Plain words, short sentences, no emoji, no exclamation marks, no lists.${input.spoken ? " Under 50 words." : ""} Write only the reply itself.`;
  const sources = facts.slice(0, 2).map((f) => f.split(/\s+/).slice(0, 20).join(" "));
  const result = (message: string, kind: TaskOut<"chat">["kind"], j: Judgement, attempt: boolean): TaskOut<"chat"> => ({
    assessment: { right: j.right ? [j.right] : [], missing: j.missing, wrong: j.wrong },
    message,
    kind,
    countsAsAttempt: attempt,
    sources,
    outsideNotes: false,
    saveable: null,
  });
  const empty: Judgement = { right: "", wrong: "", missing: "", reached: false };
  const reply = async (system: string, user: string) => {
    for (let i = 0; i < 2; i++) {
      const t = cleanReply(await gen(system, user, 220, i ? 0.6 : 0.3));
      if (t.length > 3) return t;
    }
    throw new Error("The on-device AI didn't answer. Please try again.");
  };

  // Explain mode: answer from the facts, then check understanding.
  if (!guide) {
    const text = await reply(`${voice}\nAnswer the student's question using the FACTS in 2-3 sentences, with a small example if it helps. End with one short question that checks they understood.`, `FACTS:\n${factList}\n\nSTUDENT: ${last}`);
    return result(text, "reveal", empty, false);
  }

  // A new question: the first step, without the answer.
  if (isNew) {
    const text = await reply(
      `${voice}\nThe student wants to work out QUESTION by themselves, so do NOT give the answer. Ask ONE short question about something they probably already know that leads towards the answer (use the FACTS to choose it). Not a yes/no question.`,
      `QUESTION: ${goal}\nFACTS:\n${factList}`,
    );
    return result(text, "question", empty, false);
  }

  // Step 1: judge the answer.
  const judged = lazy
    ? empty
    : readJudgement(
        await gen(
          `Compare the STUDENT ANSWER with the FACTS. Reply with one flat JSON object only:
{"right": "the part of the answer that matches the facts, in the student's words, or none",
 "wrong": "a part of the answer that contradicts the facts, or none",
 "missing": "the next fact the student still needs to answer the question, or none",
 "reached": true if the answer already answers the question, else false}`,
          `QUESTION: ${goal}\nFACTS:\n${factList}\nSTUDENT ANSWER: ${last}`,
          200,
          0.2,
        ),
      );
  const reached = !lazy && (judged.reached || (!!judged.right && !judged.missing));
  // The next idea to lead to: the first relevant fact none of their answers has covered yet.
  const said = new Set(wordsOf(msgs.filter((m) => m.role === "student").map((m) => m.text).join(" ")));
  const covered = (f: string) => {
    const w = wordsOf(f);
    return w.length > 0 && w.filter((x) => said.has(x)).length / w.length >= 0.5;
  };
  // Most relevant to the question first, so the next step heads straight for the answer.
  const goalWords = new Set(wordsOf(goal));
  // Related to the question, and adding something new (facts that only restate it rank lower).
  const score = (f: string) => {
    const w = wordsOf(f);
    return 2 * w.filter((x) => goalWords.has(x)).length + 0.5 * w.filter((x) => !goalWords.has(x)).length;
  };
  const byRelevance = [...facts].sort((x, y) => score(y) - score(x));
  const nextFact = byRelevance.find((f) => !covered(f)) ?? judged.missing ?? facts[0] ?? "";

  // Out of tries: the answer, crediting what was right.
  if (input.allowReveal && !reached) {
    const text = await reply(
      `${voice}\nThe student tried several times. Explain the answer to QUESTION clearly in 2-3 sentences using the FACTS.${judged.right ? " Start by saying what they got right." : ""} End by asking them to say it back in their own words.`,
      `QUESTION: ${goal}\nFACTS:\n${factList}\nWHAT THEY GOT RIGHT: ${judged.right || "nothing yet"}\nSTUDENT'S LAST ANSWER: ${last}`,
    );
    return result(text, "reveal", judged, !lazy);
  }

  // Reached it: confirm and pull it together.
  if (reached) {
    const text = await reply(
      `${voice}\nThe student has just answered QUESTION correctly. Tell them so in a few words, then sum up the full answer in one sentence using the FACTS. Talk to them, e.g. "That's it. You've got the key steps: ..."`,
      `QUESTION: ${goal}\nFACTS:\n${factList}\nSTUDENT ANSWER: ${last}`,
    );
    return { ...result(text, "praise", { ...judged, missing: "" }, true), saveable: null };
  }

  // Step 2: the reply, in parts a small model can do well. Credit what's right (fixed wording), say why a
  // wrong part is wrong (one sentence), then ask one question whose answer is the next idea.
  const short = (t: string, n = 14) => {
    const w = t.replace(/[.!?]+$/, "").split(/\s+/);
    return w.length > n ? `${w.slice(0, n).join(" ")}…` : w.join(" ");
  };
  const parts: string[] = [];
  if (judged.right) {
    const r = short(judged.right).replace(/^(yes,?\s*)/i, "");
    parts.push(`Yes, "${r.charAt(0).toLowerCase()}${r.slice(1)}" is part of it.`);
  }
  else if (!lazy) parts.push("Not quite yet.");
  if (judged.wrong) {
    parts.push(
      await reply(
        `${voice}\nIn ONE short sentence, tell the student kindly why this part of their answer isn't right, using the FACTS. Don't give the full answer to QUESTION.`,
        `QUESTION: ${goal}\nFACTS:\n${factList}\nTHE PART THAT ISN'T RIGHT: ${judged.wrong}`,
      ),
    );
  }
  if (lazy) {
    // Stuck: a line from the notes with the key words blanked out.
    const words = nextFact.split(/\s+/);
    const keyIdx = words.map((w, k) => ({ w, k })).filter(({ w }) => w.replace(/\W/g, "").length > 5).slice(0, 2).map(({ k }) => k);
    const gap = words.map((w, k) => (keyIdx.includes(k) ? "___" : w)).join(" ");
    parts.push(`Let's make it smaller. Here's a line from your notes: "${gap.replace(/[.!?]+$/, "")}". What fills the gaps?`);
  } else {
    parts.push(
      await reply(
        `${voice}\nWrite ONE short question for the student whose answer is the IDEA below. It should lead them towards answering QUESTION. Do not include the answer in the question. Not a yes/no question.`,
        `QUESTION: ${goal}\nIDEA: ${nextFact}`,
      ),
    );
  }
  const text = parts.join(" ");
  return result(text, lazy ? "hint" : "question", judged, !lazy);
}
