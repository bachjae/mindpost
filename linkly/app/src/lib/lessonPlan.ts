// A guided lesson through a notebook's notes: read one section, then answer the questions that are about
// that section, before moving to the next. Reading and recalling in small steps is what makes notes stick;
// this turns the study guide into that, with no AI call (the questions are the notebook's own quiz and term cards).
import { aboutKey, maskTerm, typable, type PopQuestion } from "./pop";
import { parseGuide, topicWords } from "./studyGuide";
import type { Notebook } from "./types";

export interface LessonStep {
  heading: string;
  /** The section's Markdown body, as written in the guide. */
  body: string;
  questions: PopQuestion[];
}

/**
 * The lesson for a notebook. Every question is given to the section it shares the most subject words with
 * (and to no other); a section keeps at most `perSection`. Questions that fit no section well are asked
 * together at the end, under "Putting it together". Sections with nothing to ask are still read.
 */
export function lessonPlan(nb: Pick<Notebook, "id" | "title" | "guide" | "quiz" | "flashcards">, perSection = 3, now = new Date()): LessonStep[] {
  if (!nb.guide) return [];
  const g = parseGuide(nb.guide);
  const sections = g.sections.filter((s) => s.body.trim());
  if (!sections.length) return [];
  const words = sections.map((s) => new Set(topicWords(`${s.heading} ${s.body}`)));

  const items: { q: PopQuestion; about: string }[] = [];
  for (const x of nb.quiz ?? []) {
    if (x.options.length < 2 || x.answer >= x.options.length) continue;
    items.push({ about: `${x.question} ${x.options[x.answer]} ${x.why}`, q: { kind: "choice", key: `q-${x.id}`, nbId: nb.id, id: x.id, topic: nb.title, question: x.question, options: x.options, answer: x.answer, why: x.why, fresh: !x.card } });
  }
  for (const c of nb.flashcards ?? []) {
    if (!typable(c)) continue;
    items.push({ about: `${c.front} ${c.back}`, q: { kind: "type", key: `c-${c.id}`, nbId: nb.id, id: c.id, topic: nb.title, prompt: maskTerm(c.back, c.front), answer: c.front.trim(), fresh: !c.card } });
  }

  const steps: LessonStep[] = sections.map((s) => ({ heading: s.heading, body: s.body, questions: [] }));
  const loose: PopQuestion[] = [];
  // Items due or never seen come before ones still fresh in memory (a lesson can be taken again later).
  const due = (q: PopQuestion) => {
    const card = q.kind === "choice" ? nb.quiz?.find((x) => x.id === q.id)?.card : nb.flashcards?.find((x) => x.id === q.id)?.card;
    return !card || new Date(card.due).getTime() <= now.getTime() ? 0 : 1;
  };
  // One question per term: asked twice, the first answer (and its feedback) gives the second away.
  const asked = new Set<string>();
  for (const it of [...items].sort((a, b) => due(a.q) - due(b.q))) {
    const term = aboutKey(it.q);
    if (asked.has(term)) continue;
    const mine = topicWords(it.about);
    let best = -1;
    let bestScore = 0;
    words.forEach((w, i) => {
      const score = mine.filter((x) => w.has(x)).length / Math.max(1, mine.length);
      if (score > bestScore) {
        bestScore = score;
        best = i;
      }
    });
    // At least half of what the question is about should be in the section, or reading it wouldn't answer it.
    if (best >= 0 && bestScore >= 0.5 && steps[best].questions.length < perSection) {
      steps[best].questions.push(it.q);
      asked.add(term);
    } else if (best < 0 || bestScore < 0.5) {
      loose.push(it.q);
      asked.add(term);
    }
  }
  // A section's choose-questions and type-questions take turns.
  for (const s of steps) {
    const choice = s.questions.filter((q) => q.kind === "choice");
    const typed = s.questions.filter((q) => q.kind === "type");
    s.questions = [];
    for (let i = 0; i < Math.max(choice.length, typed.length); i++) s.questions.push(...[choice[i], typed[i]].filter((q): q is PopQuestion => !!q));
  }
  if (loose.length) steps.push({ heading: "Putting it together", body: "", questions: loose.slice(0, perSection + 2) });
  return steps;
}

/** How many questions a lesson asks in all. */
export function lessonLength(steps: LessonStep[]): number {
  return steps.reduce((n, s) => n + s.questions.length, 0);
}
