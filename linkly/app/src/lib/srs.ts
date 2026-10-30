// Spaced repetition (FSRS) on links, plus mastery / star brightness helpers.
import { createEmptyCard, fsrs, type Card, type Grade } from "ts-fsrs";
import type { ConceptMap, LinkRecord, Myth, Notebook, Rating, StoredCard } from "./types";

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

/** Concept mastery = average of its links. No links = 0. */
export function conceptMastery(map: ConceptMap, conceptId: string, now = new Date()): number {
  const links = map.links.filter((l) => l.source === conceptId || l.target === conceptId);
  if (!links.length) return 0;
  return links.reduce((s, l) => s + linkMastery(l, now), 0) / links.length;
}

export function conceptLevel(map: ConceptMap, conceptId: string, now = new Date()): MasteryLevel {
  const links = map.links.filter((l) => l.source === conceptId || l.target === conceptId);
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
  | { kind: "link"; notebookId: string; mapId: string; linkId: string; urgency: number }
  | { kind: "myth"; notebookId: string; mythId: string; urgency: number }
  | { kind: "connect"; notebookId: string; mapId: string; urgency: number };

/** Links that are due (fading) across notebooks, most faded first. */
export function dueLinks(notebooks: Notebook[], now = new Date()): QueueItem[] {
  const items: QueueItem[] = [];
  for (const nb of notebooks) {
    for (const m of nb.maps) {
      for (const l of m.links) {
        if (isDue(l.card, now)) {
          items.push({ kind: "link", notebookId: nb.id, mapId: m.id, linkId: l.id, urgency: 1 - retrievability(l.card, now) });
        }
      }
    }
  }
  return items.sort((a, b) => b.urgency - a.urgency);
}

export function newLinks(notebooks: Notebook[]): QueueItem[] {
  const items: QueueItem[] = [];
  for (const nb of notebooks)
    for (const m of nb.maps)
      for (const l of m.links)
        if (!l.card) items.push({ kind: "link", notebookId: nb.id, mapId: m.id, linkId: l.id, urgency: 0.5 });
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

/** 5-minute rescue: only fading links + due myths, capped. */
export function rescueQueue(notebooks: Notebook[], now = new Date(), cap = 8): QueueItem[] {
  const links = dueLinks(notebooks, now);
  const myths = dueMyths(notebooks, now).slice(0, 2);
  return [...myths, ...links].slice(0, cap);
}

/** Deep session: due links, myths, new links, plus prompts to connect unlinked concepts. */
export function deepQueue(notebooks: Notebook[], now = new Date(), cap = 16): QueueItem[] {
  const out: QueueItem[] = [...dueLinks(notebooks, now).slice(0, 8), ...dueMyths(notebooks, now).slice(0, 3)];
  const fresh = newLinks(notebooks).slice(0, 6);
  out.push(...fresh);
  // Maps with unlinked concepts get a "make a connection" step.
  for (const nb of notebooks) {
    for (const m of nb.maps) {
      const linked = new Set(m.links.flatMap((l) => [l.source, l.target]));
      if (m.concepts.some((c) => !linked.has(c.id))) {
        out.push({ kind: "connect", notebookId: nb.id, mapId: m.id, urgency: 0.3 });
        break;
      }
    }
  }
  return out.slice(0, cap);
}

export function countFading(notebooks: Notebook[], now = new Date()): number {
  return dueLinks(notebooks, now).length + dueMyths(notebooks, now).length;
}
