// Spaced repetition (FSRS) on links, plus mastery / star brightness helpers.
import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";
import { DEFAULT_DAILY_NEW, isGhost, type StudyCard, type ConceptMap, type LinkRecord, type Myth, type Notebook, type Profile, type QuestionDepth, type QuizCard, type Rating, type StoredCard } from "./types";
import { dayKey } from "./util";

const scheduler = fsrs({ enable_fuzz: true, request_retention: 0.9 });

export function toStored(card: Card): StoredCard {
  return {
    ...card,
    due: card.due.toISOString(),
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

export function fromStored(c: StoredCard): Card {
  return {
    ...c,
    state: c.state as Card["state"],
    due: new Date(c.due),
    last_review: c.last_review ? new Date(c.last_review) : undefined,
  };
}

export function schedule(card: StoredCard | null, rating: Rating, now = new Date()): StoredCard {
  const base = card ? fromStored(card) : createEmptyCard(now);
  const result = scheduler.next(base, now, rating as Grade);
  return toStored(result.card);
}

/** Probability the student still remembers (0..1). Never-reviewed = 0. */
export function retrievability(card: StoredCard | null, now = new Date()): number {
  if (!card || !card.last_review) return 0;
  return scheduler.get_retrievability(fromStored(card), now, false);
}

export function isDue(card: StoredCard | null, now = new Date()): boolean {
  if (!card) return false;
  return new Date(card.due).getTime() <= now.getTime();
}

/** Rating from how the tutor exchange went. */
export function ratingFromAttempt(opts: { hintsUsed: number; revealed: boolean; excellent?: boolean }): Rating {
  if (opts.revealed) return 1;
  if (opts.hintsUsed >= 1) return 2;
  return opts.excellent ? 4 : 3;
}

/** Link strength 0..1: memory now × how stable the memory is. */
export function linkMastery(link: { card: StoredCard | null }, now = new Date()): number {
  const card = link.card;
  if (!card || !card.last_review) return 0;
  const r = retrievability(card, now);
  const stability = Math.min(1, card.stability / 21);
  return Math.max(0, Math.min(1, r * (0.45 + 0.55 * stability)));
}

export type MasteryLevel = "new" | "weak" | "learning" | "strong";

/** Links the student has made their own (ghost links don't count toward mastery yet). */
export function realLinks(map: ConceptMap): LinkRecord[] {
  return map.links.filter((l) => !isGhost(l));
}

/**
 * Question depth grows with memory strength: explain a new or shaky link,
 * apply a link you're learning, reason about what-ifs on a strong one.
 */
export function questionDepth(link: LinkRecord, now = new Date()): QuestionDepth {
  if (isGhost(link) || !link.card?.last_review) return "explain";
  const last = link.history[link.history.length - 1];
  if (last && last.rating <= 2) return "explain";
  // What-ifs only once the link has held up at least twice.
  if (linkLevel(link, now) === "strong" && link.history.filter((h) => h.rating >= 3).length >= 2) return "transfer";
  return "apply";
}

export function linkLevel(link: LinkRecord, now = new Date()): MasteryLevel {
  if (!link.card || !link.card.last_review) return "new";
  const last = link.history[link.history.length - 1];
  const r = retrievability(link.card, now);
  if ((last && last.rating === 1) || r < 0.7) return "weak";
  if (link.card.stability >= 7 && r >= 0.85) return "strong";
  return "learning";
}

export const LEVEL_COLORS: Record<MasteryLevel, string> = {
  new: "var(--muted)",
  weak: "var(--coral)",
  learning: "var(--amber)",
  strong: "var(--green)",
};

export const LEVEL_LABELS: Record<MasteryLevel, string> = {
  new: "Not quizzed yet",
  weak: "Weak",
  learning: "Learning",
  strong: "Mastered",
};

/** Concept mastery = average of its (real) links. No links = 0. */
export function conceptMastery(map: ConceptMap, conceptId: string, now = new Date()): number {
  const links = realLinks(map).filter((l) => l.source === conceptId || l.target === conceptId);
  if (!links.length) return 0;
  return links.reduce((s, l) => s + linkMastery(l, now), 0) / links.length;
}

export function conceptLevel(map: ConceptMap, conceptId: string, now = new Date()): MasteryLevel {
  const links = realLinks(map).filter((l) => l.source === conceptId || l.target === conceptId);
  if (!links.length || links.every((l) => !l.card)) return "new";
  const m = conceptMastery(map, conceptId, now);
  if (m < 0.35) return "weak";
  if (m < 0.7) return "learning";
  return "strong";
}

/** A star counts as "lit" once its concept mastery reaches this. */
export const LIT_THRESHOLD = 0.5;

export function litStars(nb: Notebook, now = new Date()): number {
  let n = 0;
  for (const m of nb.maps) for (const c of m.concepts) if (conceptMastery(m, c.id, now) >= LIT_THRESHOLD) n++;
  return n;
}

export function notebookMastery(nb: Notebook, now = new Date()): number {
  const all = nb.maps.flatMap((m) => m.concepts.map((c) => conceptMastery(m, c.id, now)));
  if (!all.length) return 0;
  return all.reduce((a, b) => a + b, 0) / all.length;
}

export type QueueItem =
  | { kind: "link"; notebookId: string; mapId: string; linkId: string; urgency: number; fresh?: boolean }
  | { kind: "myth"; notebookId: string; mythId: string; urgency: number };

// ---------- exams ----------

/** Local midnight of a YYYY-MM-DD day. */
function dayStart(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Whole days from today until the exam (0 = exam is today, negative = past). Null if no exam. */
export function daysUntilExam(nb: Pick<Notebook, "examDate">, now = new Date()): number | null {
  if (!nb.examDate) return null;
  const today = dayStart(dayKey(now));
  return Math.round((dayStart(nb.examDate).getTime() - today.getTime()) / 86_400_000);
}

/** Exams within this many days change pacing and scheduling. */
export const EXAM_WINDOW_DAYS = 45;

function upcomingExam(nb: Notebook, now: Date): number | null {
  const d = daysUntilExam(nb, now);
  return d !== null && d >= 0 && d <= EXAM_WINDOW_DAYS ? d : null;
}

/**
 * Reviews shouldn't land after the exam. If the next review would come later than the
 * evening before the exam, pull it in to then, so memory peaks on exam day.
 */
export function fitToExam(card: StoredCard, examDate: string | undefined, now = new Date()): StoredCard {
  if (!examDate) return card;
  const eve = new Date(dayStart(examDate).getTime() - 6 * 3_600_000); // 6 pm the day before
  if (eve.getTime() <= now.getTime() + 3_600_000) return card;
  if (new Date(card.due).getTime() <= eve.getTime()) return card;
  return { ...card, due: eve.toISOString() };
}

/** Links still to learn (ghost or never quizzed). */
export function unseenLinks(nb: Notebook): { mapId: string; link: LinkRecord }[] {
  return nb.maps.flatMap((m) => m.links.filter((l) => isGhost(l) || !l.card).map((link) => ({ mapId: m.id, link })));
}

/** New links per day needed to see everything once, with the last day before the exam left for review. */
export function examPace(nb: Notebook, now = new Date()): number {
  const d = upcomingExam(nb, now);
  if (d === null) return 0;
  const unseen = unseenLinks(nb).length;
  if (!unseen) return 0;
  return Math.ceil(unseen / Math.max(1, d - 1));
}

// ---------- queues ----------

function introducedOn(link: LinkRecord, day: string): boolean {
  const first = link.history[0];
  return !!first && dayKey(new Date(first.at)) === day;
}

/** How many links were learned for the first time today. */
export function newToday(notebooks: Notebook[], now = new Date()): number {
  const day = dayKey(now);
  let n = 0;
  for (const nb of notebooks) for (const m of nb.maps) for (const l of m.links) if (introducedOn(l, day)) n++;
  return n;
}

/** Links that are due (fading) across notebooks, most faded first. Exams coming up go first. */
export function dueLinks(notebooks: Notebook[], now = new Date()): QueueItem[] {
  const items: QueueItem[] = [];
  for (const nb of notebooks) {
    const exam = upcomingExam(nb, now);
    const boost = exam === null ? 0 : 1 + (EXAM_WINDOW_DAYS - exam) / EXAM_WINDOW_DAYS;
    for (const m of nb.maps) {
      for (const l of m.links) {
        if (!isGhost(l) && isDue(l.card, now)) {
          items.push({ kind: "link", notebookId: nb.id, mapId: m.id, linkId: l.id, urgency: boost + 1 - retrievability(l.card, now) });
        }
      }
    }
  }
  return items.sort((a, b) => b.urgency - a.urgency);
}

/** Links to learn: Memo's ghost links and student links never quizzed. Notebooks with the nearest exam first. */
export function newLinks(notebooks: Notebook[], now = new Date()): QueueItem[] {
  const ordered = [...notebooks].sort((a, b) => (upcomingExam(a, now) ?? 999) - (upcomingExam(b, now) ?? 999));
  const items: QueueItem[] = [];
  for (const nb of ordered)
    for (const { mapId, link } of unseenLinks(nb)) items.push({ kind: "link", notebookId: nb.id, mapId, linkId: link.id, urgency: 0.5, fresh: true });
  return items;
}

export function mythIsDue(myth: Myth, now = new Date()): boolean {
  return myth.status === "active" && (!myth.card || isDue(myth.card, now));
}

export function dueMyths(notebooks: Notebook[], now = new Date()): QueueItem[] {
  const items: QueueItem[] = [];
  for (const nb of notebooks)
    for (const myth of nb.myths)
      if (mythIsDue(myth, now)) items.push({ kind: "myth", notebookId: nb.id, mythId: myth.id, urgency: 0.8 });
  return items;
}

/** Rough minutes per item, used to fill a time-boxed session. */
export const ITEM_MINUTES = { review: 1, myth: 1.5, fresh: 2 } as const;

/** How many new links may still be learned today: the daily cap, raised if an exam needs a faster pace. */
export function newAllowance(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, now = new Date()): number {
  const cap = profile.dailyNew ?? DEFAULT_DAILY_NEW;
  const base = Math.max(0, cap - newToday(notebooks, now));
  const day = dayKey(now);
  let exam = 0;
  for (const nb of notebooks) {
    const pace = examPace(nb, now);
    if (!pace) continue;
    let today = 0;
    for (const m of nb.maps) for (const l of m.links) if (introducedOn(l, day)) today++;
    exam += Math.max(0, pace - today);
  }
  return Math.max(base, exam);
}

export interface StudyPlan {
  queue: QueueItem[];
  due: number; // fading links + myths available
  fresh: number; // new links available in total
  freshAllowed: number; // new links allowed today
}

/**
 * One Study button: fill the chosen minutes with due links first, then due myths,
 * then new links (within today's allowance).
 */
export function studyPlan(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, minutes: number, now = new Date()): StudyPlan {
  const due = dueLinks(notebooks, now);
  const myths = dueMyths(notebooks, now);
  const fresh = newLinks(notebooks, now);
  const freshAllowed = Math.min(fresh.length, newAllowance(notebooks, profile, now));
  const queue: QueueItem[] = [];
  let budget = minutes;
  const take = (item: QueueItem, cost: number) => {
    if (budget <= 0) return false;
    queue.push(item);
    budget -= cost;
    return true;
  };
  for (const d of due) if (!take(d, ITEM_MINUTES.review)) break;
  for (const m of myths.slice(0, 3)) if (!take(m, ITEM_MINUTES.myth)) break;
  for (const f of fresh.slice(0, freshAllowed)) if (!take(f, ITEM_MINUTES.fresh)) break;
  return { queue, due: due.length + myths.length, fresh: fresh.length, freshAllowed };
}

/** After a lesson: the map's fading links, then the ones still to learn (Memo's ghost links first). */
export function mapQuiz(nb: Notebook, mapId: string, now = new Date(), size = 12): QueueItem[] {
  const map = nb.maps.find((m) => m.id === mapId);
  if (!map) return [];
  const due = realLinks(map)
    .filter((l) => isDue(l.card, now))
    .map((l) => ({ kind: "link" as const, notebookId: nb.id, mapId, linkId: l.id, urgency: 1 }));
  const fresh = [...map.links.filter(isGhost), ...realLinks(map).filter((l) => !l.card)].map((l) => ({
    kind: "link" as const,
    notebookId: nb.id,
    mapId,
    linkId: l.id,
    urgency: 0.5,
    fresh: true,
  }));
  return [...due, ...fresh].slice(0, size);
}

/** Exam practice test: weakest learned links first, then unseen ones, mixed across maps. */
export function practiceTest(nb: Notebook, now = new Date(), size = 10): QueueItem[] {
  const learned = nb.maps
    .flatMap((m) => realLinks(m).filter((l) => l.card?.last_review).map((l) => ({ m, l, r: linkMastery(l, now) })))
    .sort((a, b) => a.r - b.r)
    .map(({ m, l }) => ({ kind: "link" as const, notebookId: nb.id, mapId: m.id, linkId: l.id, urgency: 1 }));
  const unseen = unseenLinks(nb).map(({ mapId, link }) => ({ kind: "link" as const, notebookId: nb.id, mapId, linkId: link.id, urgency: 0.5, fresh: true }));
  return [...learned, ...unseen].slice(0, size);
}

export function countFading(notebooks: Notebook[], now = new Date()): number {
  return dueLinks(notebooks, now).length + dueMyths(notebooks, now).length;
}

/**
 * Today's review: everything due (most forgotten first), misconceptions, then new connections up to the daily cap.
 * `max` keeps a sitting short; `more` lifts the new-connection cap by 5 for one sitting.
 */
export function reviewQueue(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, opts: { max?: number; more?: boolean } = {}, now = new Date()): QueueItem[] {
  const max = opts.max ?? 20;
  const due = dueLinks(notebooks, now);
  const myths = dueMyths(notebooks, now).slice(0, 3);
  const fresh = newLinks(notebooks, now);
  const allowed = Math.min(fresh.length, newAllowance(notebooks, profile, now) + (opts.more ? 5 : 0));
  return [...due, ...myths, ...fresh.slice(0, allowed)].slice(0, max);
}

/** What's waiting, for the counts on Home and the Study tab. */
export function reviewCounts(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, now = new Date()): { due: number; fresh: number; freshToday: number } {
  const due = dueLinks(notebooks, now).length + dueMyths(notebooks, now).length;
  const fresh = newLinks(notebooks, now).length;
  return { due, fresh, freshToday: Math.min(fresh, newAllowance(notebooks, profile, now)) };
}

/** When the next review comes due in these notebooks (null: nothing scheduled). */
export function nextDue(notebooks: Notebook[], now = new Date()): Date | null {
  let best: number | null = null;
  for (const nb of notebooks)
    for (const m of nb.maps)
      for (const l of m.links) {
        if (isGhost(l) || !l.card) continue;
        const t = new Date(l.card.due).getTime();
        if (t > now.getTime() && (best === null || t < best)) best = t;
      }
  return best === null ? null : new Date(best);
}

// ---------- flashcards ----------

/** New flashcards introduced per notebook per session. */
export const NEW_CARDS_PER_SESSION = 10;

export function dueCards(nb: Pick<Notebook, "flashcards">, now = new Date()): StudyCard[] {
  return (nb.flashcards ?? []).filter((c) => c.card && isDue(c.card, now));
}

export function newCards(nb: Pick<Notebook, "flashcards">): StudyCard[] {
  return (nb.flashcards ?? []).filter((c) => !c.card);
}

/** A flashcard session: due cards (most forgotten first), then a few new ones. */
export function cardQueue(nb: Pick<Notebook, "flashcards">, now = new Date(), newMax = NEW_CARDS_PER_SESSION): StudyCard[] {
  const due = dueCards(nb, now).sort((a, b) => retrievability(a.card, now) - retrievability(b.card, now));
  return [...due, ...newCards(nb).slice(0, newMax)];
}

export function countDueCards(notebooks: Notebook[], now = new Date()): number {
  return notebooks.reduce((n, nb) => n + dueCards(nb, now).length, 0);
}

// ---------- quiz questions ----------

export function dueQuiz(nb: Pick<Notebook, "quiz">, now = new Date()): QuizCard[] {
  return (nb.quiz ?? []).filter((q) => q.card && isDue(q.card, now));
}

export function newQuiz(nb: Pick<Notebook, "quiz">): QuizCard[] {
  return (nb.quiz ?? []).filter((q) => !q.card);
}

/**
 * Everything waiting to be practised: connections, misconceptions, flashcards and quiz questions together.
 * `fresh` counts new items within today's allowance (so a big import doesn't read as 500 things to do today).
 */
export function practiceCounts(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, now = new Date()): { due: number; fresh: number; waiting: number } {
  const links = reviewCounts(notebooks, profile, now);
  let due = links.due;
  let fresh = links.freshToday;
  for (const nb of notebooks) {
    due += dueCards(nb, now).length + dueQuiz(nb, now).length;
    fresh += Math.min(NEW_CARDS_PER_SESSION, newCards(nb).length) + Math.min(NEW_CARDS_PER_SESSION, newQuiz(nb).length);
  }
  return { due, fresh, waiting: due + fresh };
}

/** How well a notebook is known, over everything in it that can be practised (0..1). */
export function knownShare(nb: Notebook, now = new Date()): number {
  const all = [
    ...nb.maps.flatMap((m) => m.concepts.filter((c) => m.links.some((l) => l.source === c.id || l.target === c.id)).map((c) => conceptMastery(m, c.id, now))),
    ...(nb.flashcards ?? []).map((c) => linkMastery(c, now)),
    ...(nb.quiz ?? []).map((q) => linkMastery(q, now)),
  ];
  return all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;
}
