// A day-by-day plan up to an exam: weakest topics first, practice exams on the way, a light last day.
// Worked out from the notebook (no AI), so it moves by itself as the student studies.
import { dueByDay, ideasOf } from "./learner";
import { daysUntilExam, examPace } from "./srs";
import type { Notebook } from "./types";
import { addDays, dayKey } from "./util";

export interface PlanStep {
  text: string;
  href: string;
}
export interface PlanDay {
  date: string; // YYYY-MM-DD
  /** Cards, questions and connections that come due that day. */
  due: number;
  kind: "study" | "exam-practice" | "light" | "exam";
  steps: PlanStep[];
}

/** Most days shown at once. */
export const PLAN_DAYS = 14;

/** Topics, weakest first: a topic is as weak as its ideas. */
export function topicsByNeed(nb: Notebook, now = new Date()): { id: string; title: string; score: number }[] {
  const ideas = ideasOf(nb, now);
  const lost = new Set((nb.exams?.at(-1)?.weak ?? []).map((w) => w.toLowerCase()));
  return nb.maps
    .filter((m) => m.concepts.length)
    .map((m) => {
      const mine = ideas.filter((i) => m.concepts.some((c) => c.label === i.label));
      const avg = mine.length ? mine.reduce((s, i) => s + (i.level === "weak" ? Math.min(i.score, 0.2) : i.score), 0) / mine.length : 0;
      return { id: m.id, title: m.title, score: lost.has(m.title.toLowerCase()) ? avg * 0.5 : avg };
    })
    .sort((a, b) => a.score - b.score);
}

/** The plan from today to the exam (today first). Empty without an exam ahead. */
export function examPlan(nb: Notebook, now = new Date()): PlanDay[] {
  const left = daysUntilExam(nb, now);
  if (left === null || left < 0) return [];
  const today = dayKey(now);
  const total = Math.min(left + 1, PLAN_DAYS);
  const due = dueByDay(nb, total, now);
  const topics = topicsByNeed(nb, now);
  const pace = examPace(nb, now);
  // Practice exams: two days before, and about every fifth day back from there (never today or the last day).
  const practice = (d: number) => {
    const before = left - d;
    return before >= 2 && d > 0 && (before - 2) % 5 === 0;
  };
  const review: PlanStep = { text: "Review what’s due", href: `/review?nb=${nb.id}` };
  const exam: PlanStep = { text: "Practice exam", href: `/session?mode=exam&nb=${nb.id}&n=10` };
  const out: PlanDay[] = [];
  let turn = 0;
  for (let d = 0; d < total; d++) {
    const date = addDays(today, d);
    const before = left - d;
    if (before === 0) {
      out.push({ date, due: due[d], kind: "exam", steps: [{ text: "Exam day. Read your mix-ups once, then go.", href: `/nb/${nb.id}/study` }] });
      continue;
    }
    if (before === 1) {
      out.push({ date, due: due[d], kind: "light", steps: [review, { text: "Explain one topic from memory, then stop early", href: `/nb/${nb.id}/study#explain` }] });
      continue;
    }
    const steps: PlanStep[] = [];
    if (due[d] > 0 || d > 0) steps.push(review);
    if (practice(d) && nb.maps.some((m) => m.concepts.length)) steps.push(exam);
    else if (topics.length) {
      const t = topics[turn % topics.length];
      // Each time a topic comes round it is worked on another way.
      const ways: PlanStep[] = [
        { text: `Drill ${t.title}`, href: `/nb/${nb.id}/ask?mode=drill&q=${encodeURIComponent(t.title)}` },
        { text: `Explain ${t.title} from memory`, href: `/session?mode=explain&nb=${nb.id}&map=${t.id}` },
        { text: `Defend what you know about ${t.title}`, href: `/nb/${nb.id}/ask?mode=challenge` },
      ];
      steps.push(ways[Math.floor(turn / topics.length) % ways.length]);
      turn++;
    } else if (nb.guide) steps.push({ text: "Work through a section", href: `/session?mode=lesson&nb=${nb.id}` });
    if (pace > 0) steps.push({ text: `Learn ${pace} new ${pace === 1 ? "connection" : "connections"}`, href: `/session?nb=${nb.id}` });
    out.push({ date, due: due[d], kind: steps.includes(exam) ? "exam-practice" : "study", steps });
  }
  return out;
}
