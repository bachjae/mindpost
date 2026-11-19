// The Feed: an endless-feeling stream of bite-size cards built from the student's own notebooks, no AI call needed.
// What comes first is decided by spaced repetition (due, then new, then the weakest), so scrolling is studying.
import { conceptById } from "./notebook";
import { dueCards, dueLinks, dueMyths, newCards, NEW_CARDS_PER_SESSION, newLinks, retrievability } from "./srs";
import { isGhost, linkVerb, whyQuestion, type ConceptMap, type LinkRecord, type Notebook, type Profile } from "./types";

interface Base {
  /** Unique within a feed (a link can come back later as a different card). */
  key: string;
  nbId: string;
  topic: string;
}
export type FeedCard =
  | (Base & { kind: "flip"; mapId: string; linkId: string; a: string; b: string; question: string; answer: string; fresh: boolean })
  | (Base & { kind: "truefalse"; mapId: string; linkId: string; statement: string; truth: boolean; correction: string })
  | (Base & { kind: "which"; mapId: string; description: string; options: string[]; answer: string })
  | (Base & { kind: "myth"; mythId: string; statement: string; correction: string })
  /** A question/answer flashcard from an AI study set. */
  | (Base & { kind: "card"; cardId: string; front: string; back: string; fresh: boolean })
  | (Base & { kind: "fact"; text: string });

/** Small seeded random numbers, so a feed is stable for a given seed (and testable). */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

const shuffle = <T,>(arr: T[], rand: () => number) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function linkCard(nb: Notebook, map: ConceptMap, link: LinkRecord, rand: () => number, n: number, fresh: boolean): FeedCard | null {
  const src = conceptById(map, link.source);
  const tgt = conceptById(map, link.target);
  if (!src || !tgt) return null;
  const base = { nbId: nb.id, topic: map.title, mapId: map.id, linkId: link.id };
  const verb = linkVerb(link.type);
  const answer = link.explanation?.trim() || linkEvidence(nb.notes, src.label, tgt.label) || [src.description, tgt.description].filter(Boolean).join(" ") || `${src.label} ${verb} ${tgt.label}.`;
  // New material is always shown first as a flip card; known material gets variety.
  const r = fresh ? 0 : rand();
  if (r >= 0.55 && r < 0.85) {
    const others = map.concepts.filter((c) => c.id !== tgt.id && c.id !== src.id && !map.links.some((l) => l.source === src.id && l.target === c.id));
    const truth = others.length === 0 || rand() < 0.5;
    const swap = truth ? tgt : others[Math.floor(rand() * others.length)];
    return { ...base, kind: "truefalse", key: `tf-${link.id}-${n}`, statement: `${src.label} ${verb} ${swap.label}.`, truth, correction: `${src.label} ${verb} ${tgt.label}. ${link.explanation ?? ""}`.trim() };
  }
  if (r >= 0.85) {
    const pool = nb.maps.flatMap((m) => m.concepts).filter((c) => c.id !== tgt.id && c.label.toLowerCase() !== tgt.label.toLowerCase());
    if (tgt.description && tgt.description.length > 12 && pool.length >= 2) {
      const options = shuffle([tgt.label, ...shuffle(pool, rand).slice(0, 3).map((c) => c.label)], rand);
      // Don't give the answer away inside the description.
      const description = tgt.description.replace(new RegExp(tgt.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "____");
      return { ...base, kind: "which", key: `wh-${tgt.id}-${n}`, description, options: [...new Set(options)], answer: tgt.label };
    }
  }
  return { ...base, kind: "flip", key: `fl-${link.id}-${n}`, a: src.label, b: tgt.label, question: whyQuestion(src.label, link.type, tgt.label), answer, fresh };
}

/** The sentence in the notes that names both ideas: the best short answer for how they connect. */
export function linkEvidence(notes: string, a: string, b: string): string {
  const words = (x: string) => x.toLowerCase().match(/[a-z0-9]+/g)?.filter((w) => w.length > 2).map((w) => w.replace(/(es|s)$/, "")) ?? [];
  const has = (line: string, label: string) => {
    const ws = new Set(words(line));
    const need = words(label);
    return need.length > 0 && need.every((w) => ws.has(w));
  };
  const lines = notes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((x) => x.trim())
    .filter((x) => x.length > 12 && x.length < 400);
  const hit = lines.find((x) => has(x, a) && has(x, b));
  return hit ? hit.replace(/^[-*•]\s*/, "") : "";
}

/** A line from the notes worth reading on its own: the "watch" item between questions. */
function factCard(nb: Notebook, rand: () => number, n: number): FeedCard | null {
  const lines = nb.notes
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 40 && s.length < 220);
  if (!lines.length) return null;
  return { kind: "fact", key: `fa-${nb.id}-${n}`, nbId: nb.id, topic: nb.title, text: lines[Math.floor(rand() * lines.length)] };
}

/**
 * The next `count` cards. `seen` holds links already shown this sitting (they go to the back of the line).
 * Order: due reviews and myths, today's new links, then the weakest links, with a fact from the notes every so often.
 */
export function buildFeed(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, opts: { seed: number; count: number; offset: number; seen: Set<string>; now?: Date }): FeedCard[] {
  const now = opts.now ?? new Date();
  const rand = rng(opts.seed + opts.offset * 7919);
  const byId = new Map(notebooks.map((n) => [n.id, n]));
  const due = dueLinks(notebooks, now);
  const fresh = newLinks(notebooks, now);
  const myths = dueMyths(notebooks, now);
  // Everything else, weakest first, so the feed never runs dry.
  const rest: { nb: Notebook; map: ConceptMap; link: LinkRecord; r: number }[] = [];
  for (const nb of notebooks)
    for (const map of nb.maps)
      for (const link of map.links) if (!isGhost(link) && link.card) rest.push({ nb, map, link, r: retrievability(link.card, now) + rand() * 0.15 });
  rest.sort((a, b) => a.r - b.r);

  // linkId doubles as the queue key; flashcards use their card id and have no map.
  const queue: { nbId: string; mapId: string; linkId: string; fresh: boolean; card?: true }[] = [];
  const push = (nbId: string, mapId: string, linkId: string, isFresh: boolean) => queue.push({ nbId, mapId, linkId, fresh: isFresh });
  const pushCard = (nbId: string, cardId: string, isFresh: boolean) => queue.push({ nbId, mapId: "", linkId: cardId, fresh: isFresh, card: true });
  const dueFlash = notebooks.flatMap((nb) => dueCards(nb, now).map((c) => ({ nb, c })));
  dueFlash.sort((a, b) => retrievability(a.c.card, now) - retrievability(b.c.card, now));
  // Due links and due flashcards take turns, so neither waits behind the other.
  const dueL = due.filter((d) => d.kind === "link");
  for (let i = 0; i < Math.max(dueL.length, dueFlash.length); i++) {
    const d = dueL[i];
    if (d && d.kind === "link") push(d.notebookId, d.mapId, d.linkId, false);
    if (dueFlash[i]) pushCard(dueFlash[i].nb.id, dueFlash[i].c.id, false);
  }
  // New links and new flashcards take turns too.
  const freshL = fresh.slice(0, Math.max(5, profile.dailyNew ?? 10));
  const freshC = notebooks.flatMap((nb) => newCards(nb).slice(0, NEW_CARDS_PER_SESSION).map((c) => ({ nb, c })));
  for (let i = 0; i < Math.max(freshL.length, freshC.length); i++) {
    const f = freshL[i];
    if (f && f.kind === "link") push(f.notebookId, f.mapId, f.linkId, true);
    if (freshC[i]) pushCard(freshC[i].nb.id, freshC[i].c.id, true);
  }
  for (const x of rest) push(x.nb.id, x.map.id, x.link.id, false);
  // Known flashcards keep the feed going too, weakest first.
  const restCards = notebooks.flatMap((nb) => (nb.flashcards ?? []).filter((c) => c.card && !dueFlash.some((d) => d.c.id === c.id)).map((c) => ({ nb, c, r: retrievability(c.card, now) + rand() * 0.15 })));
  for (const x of restCards.sort((a, b) => a.r - b.r)) pushCard(x.nb.id, x.c.id, false);
  // Unseen first; once everything has been seen, go round again.
  const fresh1 = queue.filter((q) => !opts.seen.has(q.linkId));
  const order = [...new Map([...fresh1, ...queue].map((q) => [q.linkId, q])).values()];

  const out: FeedCard[] = [];
  const used = new Set<string>();
  let mythAt = 0;
  for (let i = 0; out.length < opts.count && order.length; i++) {
    const n = opts.offset + out.length;
    if (n > 0 && n % 7 === 3 && mythAt < myths.length) {
      const m = myths[mythAt++];
      const nb = m.kind === "myth" ? byId.get(m.notebookId) : undefined;
      const myth = nb && m.kind === "myth" ? nb.myths.find((x) => x.id === m.mythId) : undefined;
      if (nb && myth) {
        out.push({ kind: "myth", key: `my-${myth.id}-${n}`, nbId: nb.id, topic: myth.title, mythId: myth.id, statement: myth.statement, correction: myth.correction });
        continue;
      }
    }
    if (n > 0 && n % 6 === 5) {
      const nb = notebooks[Math.floor(rand() * notebooks.length)];
      const f = nb && factCard(nb, rand, n);
      if (f) {
        out.push(f);
        continue;
      }
    }
    const q = order[i % order.length];
    const nb = byId.get(q.nbId);
    if (q.card) {
      const sc = nb?.flashcards?.find((c) => c.id === q.linkId);
      const isFresh = q.fresh && !opts.seen.has(q.linkId) && !used.has(q.linkId);
      used.add(q.linkId);
      if (nb && sc) out.push({ kind: "card", key: `sc-${sc.id}-${n}`, nbId: nb.id, topic: nb.title, cardId: sc.id, front: sc.front, back: sc.back, fresh: isFresh });
      if (i > opts.count * 4) break;
      continue;
    }
    const map = nb?.maps.find((m) => m.id === q.mapId);
    const link = map?.links.find((l) => l.id === q.linkId);
    // A link met before (this batch or earlier) comes back in a different form, not as the same new card.
    const card = nb && map && link ? linkCard(nb, map, link, rand, n, q.fresh && !opts.seen.has(q.linkId) && !used.has(q.linkId)) : null;
    used.add(q.linkId);
    if (card) out.push(card);
    if (i > opts.count * 4) break; // nothing usable left
  }
  return out;
}
