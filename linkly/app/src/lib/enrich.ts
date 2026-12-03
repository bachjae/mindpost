"use client";
// After the notes are written the notebook opens at once; the rest of the study material (more flashcards,
// multiple-choice questions, the diagrams' ideas and connections) is made in the background, one job at a time.
import { extractAll, flashcardsFor, quizFor } from "./ai/client";
import { addStudyCards, mapsFromExtract, quizCards, studyText } from "./notebook";
import { termQuestions } from "./pop";
import { parseGuide, withChecks } from "./studyGuide";
import { learnerFor } from "./learner";
import { DEFAULT_PROFILE, type Notebook, type Pending, type Profile } from "./types";

export const PENDING_LABEL: Record<Pending, string> = {
  cards: "Writing flashcards",
  quiz: "Writing quiz questions",
  maps: "Drawing diagrams",
};

/** Do one job. Returns the change to make to the notebook as it is by then (it may have changed meanwhile). */
export async function runPending(nb: Notebook, job: Pending, profile: Profile = DEFAULT_PROFILE): Promise<(cur: Notebook) => Notebook> {
  const text = studyText(nb);
  if (text.trim().length < 20) return (cur) => cur;
  const about = learnerFor(nb, profile);
  if (job === "cards") {
    const cards = await flashcardsFor(text, nb.title, (nb.flashcards ?? []).map((c) => c.front), about);
    // Notes that came back without check questions get theirs from these cards.
    return (cur) => {
      const next = addStudyCards(cur, cards);
      return next.guide ? { ...next, guide: withChecks(next.guide, cards) } : next;
    };
  }
  if (job === "quiz") {
    // Questions straight from the key terms can't be wrong; the AI's questions (why, what if) come on top.
    // If the AI can't write any, the notebook still gets its base of questions.
    const sure = nb.guide ? termQuestions(parseGuide(nb.guide).terms) : [];
    const written = await quizFor(text, nb.title, (nb.quiz ?? []).map((q) => q.question), about).catch((e) => {
      if (!sure.length) throw e;
      return [];
    });
    // Take turns, so practice doesn't open with six of one kind.
    const qs = Array.from({ length: Math.max(sure.length, written.length) }, (_, i) => [written[i], sure[i]]).flat().filter((q) => !!q);
    return (cur) => {
      const fresh = quizCards(qs, cur.quiz ?? []);
      return fresh.length ? { ...cur, quiz: [...(cur.quiz ?? []), ...fresh] } : cur;
    };
  }
  const out = await extractAll(text, nb.title);
  const maps = mapsFromExtract(out).filter((m) => m.concepts.length >= 2);
  return (cur) => ({ ...cur, subject: cur.subject || out.subject, maps: [...cur.maps, ...maps] });
}

/** The notebook with one job taken off its list. */
export function withoutPending(nb: Notebook, job: Pending): Notebook {
  const rest = (nb.pending ?? []).filter((p) => p !== job);
  return { ...nb, pending: rest.length ? rest : undefined };
}
