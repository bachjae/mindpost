// Which way of studying works best for this student. A method is judged by what is still remembered the next
// time an item comes up on a later day, not by how well the session itself went: matching feels easier than
// recalling, so scores on the day would only rank the methods by difficulty.
import type { Profile, StudyMethod } from "./types";
import { dayKey } from "./util";

export const METHOD_LABEL: Record<StudyMethod, string> = {
  questions: "Multiple choice",
  typing: "Typing the term",
  cards: "Flashcards",
  truefalse: "True or false",
  recall: "Written answers",
  match: "Match",
  explain: "Explaining it back",
};

/** Later answers a method needs before it is ranked. */
export const MIN_LATER = 10;
const KEEP = 600;

/** Items studied just now. With `right`, the answer also counts for whichever method was used last, on an earlier day. */
export function noteStudy(p: Profile, via: StudyMethod, items: { id: string; right?: boolean }[], today = dayKey()): Profile {
  const last = { ...p.lastMethod };
  const methods = { ...p.methods };
  for (const { id, right } of items) {
    const prev = last[id];
    if (prev && right !== undefined && prev[1] < today) {
      const m = methods[prev[0]] ?? { n: 0, ok: 0 };
      methods[prev[0]] = { n: m.n + 1, ok: m.ok + (right ? 1 : 0) };
    }
    last[id] = [via, today];
  }
  const all = Object.entries(last);
  const lastMethod = all.length > KEEP ? Object.fromEntries(all.sort((a, b) => (a[1][1] < b[1][1] ? 1 : -1)).slice(0, KEEP)) : last;
  return { ...p, methods, lastMethod };
}

export interface MethodRow {
  method: StudyMethod;
  n: number;
  ok: number;
  share: number;
  ranked: boolean;
}

/** Methods, best first. `best` is set only when the lead is larger than chance would easily give. */
export function rankMethods(p: Profile): { rows: MethodRow[]; best: StudyMethod | null; tied: boolean } {
  const rows = (Object.keys(METHOD_LABEL) as StudyMethod[])
    .map((method) => {
      const { n, ok } = p.methods?.[method] ?? { n: 0, ok: 0 };
      return { method, n, ok, share: n ? ok / n : 0, ranked: n >= MIN_LATER };
    })
    .filter((r) => r.n > 0)
    .sort((a, b) => Number(b.ranked) - Number(a.ranked) || (a.ranked ? b.share - a.share : b.n - a.n));
  const [a, b] = rows.filter((r) => r.ranked);
  if (!a || !b) return { rows, best: null, tied: false };
  // Agresti-Coull style, so 10 out of 10 isn't treated as certain.
  const v = (r: MethodRow) => {
    const q = (r.ok + 2) / (r.n + 4);
    return (q * (1 - q)) / (r.n + 4);
  };
  const clear = a.share - b.share > 1.3 * Math.sqrt(v(a) + v(b));
  return { rows, best: clear ? a.method : null, tied: !clear };
}
