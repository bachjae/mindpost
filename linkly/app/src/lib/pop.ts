// Quick questions: one question at a time that the student answers by choosing (a quiz question) or by
// typing (the term a definition describes). Used by the pop quiz that appears while using the app, the
// Home widget, and Practice. No AI call: typed answers are checked here, forgiving small spelling slips.
import { dueQuiz, isDue, newQuiz, retrievability, schedule } from "./srs";
import type { Notebook, Rating, StoredCard, StudyCard } from "./types";
import { dayKey } from "./util";

export type PopQuestion =
  | { kind: "choice"; key: string; nbId: string; id: string; topic: string; question: string; options: string[]; answer: number; why: string; fresh: boolean }
  | { kind: "type"; key: string; nbId: string; id: string; topic: string; prompt: string; answer: string; fresh: boolean };

/** A flashcard whose front is a short term (not a question): its answer can be typed and checked. */
export function typable(card: Pick<StudyCard, "front" | "back">): boolean {
  const front = card.front.trim();
  return !/[?:]$/.test(front) && front.split(/\s+/).length <= 4 && front.length <= 40 && card.back.trim().split(/\s+/).length >= 3;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The definition with the term itself blanked out (so the question doesn't answer itself). */
export function maskTerm(def: string, term: string): string {
  // "ATP (adenosine triphosphate)": the whole, and each name on its own, longest first.
  const names = [term, term.replace(/\s*\([^)]*\)\s*/g, " "), ...[...term.matchAll(/\(([^)]+)\)/g)].map((m) => m[1])].map((n) => n.trim()).filter((n, i, all) => n && all.indexOf(n) === i);
  return names.reduce((out, n) => out.replace(new RegExp(`\\b${n.split(/\s+/).map(esc).join("\\s+")}(?:e?s)?\\b`, "gi"), "____"), def);
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Edit distance where swapping two neighbouring letters ("teh") is one slip (Damerau, optimal string alignment). */
function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** Typed exactly (case, articles and plurals aside), so there's no spelling to point out. */
export function spelledRight(typed: string, answer: string): boolean {
  const a = norm(typed);
  const singular = (s: string) => s.replace(/(?<=\w{3})(es|s)\b/g, "");
  return [answer, answer.replace(/\([^)]*\)/g, " ")].some((x) => {
    const b = norm(x);
    return !!b && (a === b || singular(a) === singular(b) || a.replace(/s\b/g, "") === b.replace(/s\b/g, ""));
  });
}

/** Is the typed answer the same as the right one? Case, articles, plurals and a small typo don't matter. */
export function sameAnswer(typed: string, answer: string): boolean {
  const a = norm(typed);
  const b = norm(answer);
  if (!a || !b) return false;
  if (a === b) return true;
  const singular = (s: string) => s.replace(/(?<=\w{3})(es|s)\b/g, "");
  if (singular(a) === singular(b)) return true;
  // "Calvin cycle (light-independent reactions)": the part outside the brackets is enough.
  const plain = norm(answer.replace(/\([^)]*\)/g, " "));
  if (plain && plain !== b && sameAnswer(typed, plain)) return true;
  // About one slip per eight letters: "photosinthesis" passes, "transportation" for "transpiration" doesn't.
  const slack = b.length >= 16 ? 2 : b.length >= 5 ? 1 : 0;
  return slack > 0 && Math.abs(a.length - b.length) <= slack && editDistance(a, b) <= slack;
}

/** Every quick question the notebooks hold, most worth asking first: due, then new, then the least remembered. */
export function popQuestions(notebooks: Notebook[], now = new Date()): PopQuestion[] {
  return ranked(notebooks, now).map((x) => x.q);
}

function ranked(notebooks: Notebook[], now: Date): { q: PopQuestion; rank: number }[] {
  const out: { q: PopQuestion; rank: number }[] = [];
  for (const nb of notebooks) {
    const dueQ = new Set(dueQuiz(nb, now).map((q) => q.id));
    const newQ = new Set(newQuiz(nb).map((q) => q.id));
    for (const q of nb.quiz ?? []) {
      if (q.options.length < 2 || q.answer >= q.options.length) continue;
      const rank = dueQ.has(q.id) ? 0 : newQ.has(q.id) ? 1 : 2 + retrievability(q.card, now);
      out.push({ rank, q: { kind: "choice", key: `q-${q.id}`, nbId: nb.id, id: q.id, topic: nb.title, question: q.question, options: q.options, answer: q.answer, why: q.why, fresh: !q.card } });
    }
    for (const c of nb.flashcards ?? []) {
      if (!typable(c)) continue;
      const rank = c.card ? (isDue(c.card, now) ? 0 : 2 + retrievability(c.card, now)) : 1;
      out.push({ rank, q: { kind: "type", key: `c-${c.id}`, nbId: nb.id, id: c.id, topic: nb.title, prompt: maskTerm(c.back, c.front), answer: c.front.trim(), fresh: !c.card } });
    }
  }
  return out.sort((a, b) => a.rank - b.rank);
}

/**
 * The next quick question: from the most worth asking, with some chance (so it isn't the same one every time),
 * leaving out ones asked lately.
 */
export function pickPop(notebooks: Notebook[], rand: () => number = Math.random, skip: ReadonlySet<string> = new Set(), now = new Date()): PopQuestion | null {
  const all = popQuestions(notebooks, now);
  const pool = all.filter((q) => !skip.has(q.key));
  const from = pool.length ? pool : all;
  if (!from.length) return null;
  return from[Math.floor(rand() * Math.min(from.length, 6))];
}

/** What a question asks about, so one round doesn't ask the same term twice in two ways. */
/** The key for a term in a notebook, matching aboutKey. */
export function termKey(nbId: string, term: string): string {
  return `${nbId}:${norm(term)}`;
}

export function aboutKey(q: PopQuestion): string {
  if (q.kind === "type") return `${q.nbId}:${norm(q.answer)}`;
  return `${q.nbId}:${quizTerm(q)}`;
}

/**
 * One review round: what is due first, then new questions (at most `fresh` while older ones can fill the
 * round), then the least remembered. One question per term, and the notebooks and kinds of question take
 * turns so a round doesn't run six of one kind.
 */
export function reviewSet(notebooks: Notebook[], size = 12, now = new Date(), fresh = Math.ceil(size / 2)): PopQuestion[] {
  // The ways each term can be asked, most worth asking first.
  const byTerm = new Map<string, { q: PopQuestion; rank: number }[]>();
  for (const x of ranked(notebooks, now)) {
    const k = aboutKey(x.q);
    byTerm.set(k, [...(byTerm.get(k) ?? []), x]);
  }
  const terms = [...byTerm.values()];
  const picked: PopQuestion[] = [];
  const used = new Set<(typeof terms)[number]>();
  const take = (capNew: boolean) => {
    let newCount = picked.filter((q) => q.fresh).length;
    for (const ways of terms) {
      if (picked.length >= size) return;
      if (used.has(ways)) continue;
      // Enough new ones for now: a term already met can still be asked the way it was met.
      const can = capNew && newCount >= fresh ? ways.filter((w) => !w.q.fresh) : ways;
      if (!can.length) continue;
      // Asked one way or the other, whichever this round has had less of (among the equally due ways).
      const typed = picked.filter((q) => q.kind === "type").length;
      const want = typed * 2 < picked.length ? "type" : "choice";
      const q = (can.find((w) => w.rank === can[0].rank && w.q.kind === want) ?? can[0]).q;
      used.add(ways);
      picked.push(q);
      if (q.fresh) newCount++;
    }
  };
  take(true);
  take(false); // only new ones left to ask: the round is filled with them after all
  const groups = new Map<string, PopQuestion[]>();
  for (const q of picked) {
    const g = `${q.nbId}:${q.kind}`;
    groups.set(g, [...(groups.get(g) ?? []), q]);
  }
  const lists = [...groups.values()];
  const out: PopQuestion[] = [];
  for (let i = 0; out.length < picked.length; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

/**
 * Multiple-choice questions that cannot be wrong: "What does X mean?" with the term's own meaning among the
 * meanings of other terms from the same notes. Small models sometimes write a question whose "right" answer
 * isn't; these come straight from the key terms, so every notebook has a base of questions that can be trusted.
 */
export function termQuestions(terms: { term: string; def: string }[], max = 6): { question: string; options: string[]; answer: number; why: string }[] {
  const short = (t: { term: string; def: string }) => {
    const d = maskTerm(t.def.trim().replace(/[.;]+$/, ""), t.term);
    return d.length > 150 ? `${d.slice(0, 150).replace(/\s+\S*$/, "")}…` : d;
  };
  const usable = terms.filter((t) => t.term.trim() && t.def.trim().split(/\s+/).length >= 3);
  // Two terms with the same meaning would make two right answers.
  const distinct = usable.filter((t, i) => usable.findIndex((u) => short(u).toLowerCase() === short(t).toLowerCase()) === i);
  if (distinct.length < 4) return [];
  return distinct.slice(0, max).map((t, i) => {
    const others = [1, 2, 3].map((k) => distinct[(i + k * Math.max(1, Math.floor(distinct.length / 4))) % distinct.length]).filter((o) => o !== t);
    const wrong = [...new Set(others)].slice(0, 3);
    // Top up from the neighbours if the spread picked the same term twice.
    for (let k = 1; wrong.length < 3 && k < distinct.length; k++) {
      const o = distinct[(i + k) % distinct.length];
      if (o !== t && !wrong.includes(o)) wrong.push(o);
    }
    return { question: `What does “${t.term.trim().replace(/^(the|an?) (?=[a-z])/i, "")}” mean?`, options: [short(t), ...wrong.map(short)], answer: 0, why: `${t.term.trim()}: ${t.def.trim()}` };
  });
}

/** What a quiz question asks about: the term for "What does X mean?" and "Which term means …?", else itself. */
function quizTerm(q: { id: string; question: string; options: string[]; answer: number }): string {
  const m = q.question.match(/^What does “(.+)” mean\?$/);
  if (m) return norm(m[1]);
  // "Which term means …?" and "Fill the gap: …": the right option is the term.
  if (/^(Which term means|Fill the gap)\b/i.test(q.question) && q.options[q.answer]) return norm(q.options[q.answer]);
  return `q-${q.id}`;
}

export type TermWay = { kind: "card" | "quiz"; id: string; card: StoredCard | null; askable: boolean };

/**
 * A notebook's flashcards and quiz questions grouped by the term they ask about, so one term asked three
 * ways is one thing to practise, not three.
 */
export function termGroups(nb: Pick<Notebook, "flashcards" | "quiz">): TermWay[][] {
  const groups = new Map<string, TermWay[]>();
  const put = (k: string, w: TermWay) => groups.set(k, [...(groups.get(k) ?? []), w]);
  for (const c of nb.flashcards ?? []) put(norm(c.front.replace(/[?:]+$/, "")) || `c-${c.id}`, { kind: "card", id: c.id, card: c.card, askable: typable(c) });
  for (const q of nb.quiz ?? []) if (q.options.length >= 2 && q.answer < q.options.length) put(quizTerm(q), { kind: "quiz", id: q.id, card: q.card, askable: true });
  return [...groups.values()];
}

/** New terms a notebook introduces per day. */
export const NEW_TERMS_PER_DAY = 10;

/**
 * What Practise has waiting, counted by term: `due` terms have a way that is due, `fresh` terms haven't been
 * met yet (capped per notebook). Every "to practise" number in the app comes from here, so they agree.
 */
export function practiceCounts(notebooks: Notebook[], _profile?: unknown, now = new Date()): { due: number; fresh: number; waiting: number } {
  let due = 0;
  let fresh = 0;
  const today = dayKey(now);
  // First answered today: every way of it that has been answered was answered for the first time today.
  const metToday = (c: StoredCard) => !!c.last_review && dayKey(new Date(c.last_review)) === today && !c.elapsed_days;
  for (const nb of notebooks) {
    let newHere = 0;
    let introduced = 0;
    for (const all of termGroups(nb)) {
      // Only what a round can ask (question-style flashcards are for flipping, not typing): otherwise the count never drops.
      const ways = all.filter((w) => w.askable);
      if (!ways.length) continue;
      const cards = ways.map((w) => w.card).filter((c): c is StoredCard => !!c);
      if (cards.some((c) => isDue(c, now))) due++;
      else if (!cards.length) newHere++;
      if (cards.length && cards.every(metToday)) introduced++;
    }
    // New terms already met today use up today's allowance, so a finished round shows up in the count.
    fresh += Math.min(Math.max(0, NEW_TERMS_PER_DAY - introduced), newHere);
  }
  return { due, fresh, waiting: due + fresh };
}

/**
 * Answering a term one way counts for its other ways that are due or new too, so a round clears what it
 * covered. Returns the notebook with those ways rescheduled.
 */
export function recordTerm<T extends Pick<Notebook, "flashcards" | "quiz">>(nb: T, q: { kind: "choice" | "type"; id: string }, rating: Rating, now = new Date()): T {
  const kind = q.kind === "choice" ? "quiz" : "card";
  const group = termGroups(nb).find((ways) => ways.some((w) => w.kind === kind && w.id === q.id)) ?? [{ kind, id: q.id, card: null, askable: true }];
  const touch = new Set(group.filter((w) => (w.kind === kind && w.id === q.id) || !w.card || isDue(w.card, now)).map((w) => `${w.kind}:${w.id}`));
  return {
    ...nb,
    flashcards: (nb.flashcards ?? []).map((x) => (touch.has(`card:${x.id}`) ? { ...x, card: schedule(x.card, rating, now) } : x)),
    quiz: (nb.quiz ?? []).map((x) => (touch.has(`quiz:${x.id}`) ? { ...x, card: schedule(x.card, rating, now) } : x)),
  };
}

/**
 * After a wrong pick on "Which term means …?", the question already holds the right definition,
 * so say what the picked term means instead. Null when the notes don't define it.
 */
export function wrongPickNote(question: string, picked: string, notes: string): string | null {
  if (!/^Which term means/i.test(question.trim())) return null;
  const bare = picked.trim().replace(/^(the|an?) (?=\w)/i, "");
  const esc = bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = notes.match(new RegExp(`^[-*•>\\s]*(?:the |an? )?\\**${esc}\\**\\s*:\\**\\s*(.+)$`, "im"));
  if (!m) return null;
  let def = m[1].replace(/\*\*/g, "").trim();
  if (!def) return null;
  if (/^[A-Z][a-z]/.test(def)) def = def.charAt(0).toLowerCase() + def.slice(1);
  if (!/[.!?]$/.test(def)) def += ".";
  return `${picked.trim()} is a different idea: ${def}`;
}
