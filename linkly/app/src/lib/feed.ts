// Practice: an endless-feeling stream of bite-size cards built from the student's own notebooks, no AI call needed.
// What comes first is decided by spaced repetition (due, then new, then the weakest), so scrolling is studying.
import { conceptById, studyText } from "./notebook";
import { aboutKey, maskTerm, termKey, typable, type PopQuestion } from "./pop";
import { dueCards, dueLinks, dueMyths, dueQuiz, newCards, NEW_CARDS_PER_SESSION, newLinks, newQuiz, retrievability } from "./srs";
import { inSentence, isGhost, linkVerb, whyQuestion, type ConceptMap, type LinkRecord, type Notebook, type Profile, type StoredCard } from "./types";

interface Base {
  /** Unique within a feed (an item can come back later as a different card). */
  key: string;
  nbId: string;
  topic: string;
}
export type FeedCard =
  | (Base & { kind: "flip"; mapId: string; linkId: string; a: string; b: string; question: string; answer: string; fresh: boolean })
  | (Base & { kind: "truefalse"; mapId: string; linkId: string; statement: string; truth: boolean; correction: string })
  | (Base & { kind: "which"; mapId: string; description: string; options: string[]; answer: string })
  | (Base & { kind: "myth"; mythId: string; statement: string; correction: string })
  /** A question/answer flashcard: think, flip, say whether you knew it. */
  | (Base & { kind: "card"; cardId: string; front: string; back: string; fresh: boolean })
  /** A question marked on the spot: choose the answer (a quiz question) or type it (the term for a definition). */
  | (Base & { kind: "quick"; itemId: string; q: PopQuestion })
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

const shuffle = <T>(arr: T[], rand: () => number) => {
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
  const text = studyText(nb);
  const answer = link.explanation?.trim() || [src.description, tgt.description].filter(Boolean).join(" ") || `${src.label} ${verb} ${inSentence(tgt.label, text)}.`;
  // New material is always shown first as a flip card; known material gets variety.
  const r = fresh ? 0 : rand();
  if (r >= 0.55 && r < 0.85) {
    const others = map.concepts.filter((c) => c.id !== tgt.id && c.id !== src.id && !map.links.some((l) => l.source === src.id && l.target === c.id));
    const truth = others.length === 0 || rand() < 0.5;
    const swap = truth ? tgt : others[Math.floor(rand() * others.length)];
    return {
      ...base,
      kind: "truefalse",
      key: `tf-${link.id}-${n}`,
      statement: `${src.label} ${verb} ${inSentence(swap.label, text)}.`,
      truth,
      correction: `${src.label} ${verb} ${inSentence(tgt.label, text)}. ${link.explanation ?? ""}`.trim(),
    };
  }
  if (r >= 0.85) {
    const pool = nb.maps.flatMap((m) => m.concepts).filter((c) => c.id !== tgt.id && c.label.toLowerCase() !== tgt.label.toLowerCase());
    if (tgt.description && tgt.description.length > 12 && pool.length >= 2) {
      const options = shuffle(
        [
          tgt.label,
          ...shuffle(pool, rand)
            .slice(0, 3)
            .map((c) => c.label),
        ],
        rand,
      );
      // Don't give the answer away inside the description.
      const description = tgt.description.replace(new RegExp(tgt.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "____");
      return { ...base, kind: "which", key: `wh-${tgt.id}-${n}`, description, options: [...new Set(options)], answer: tgt.label };
    }
  }
  return { ...base, kind: "flip", key: `fl-${link.id}-${n}`, a: src.label, b: tgt.label, question: whyQuestion(src.label, link.type, tgt.label, text), answer, fresh };
}

/** A line from the notes worth reading on its own: the "watch" item between questions. */
function factCard(nb: Notebook, n: number): FeedCard | null {
  const lines = studyText(nb)
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) =>
      s
        .trim()
        .replace(/^(?:\d+\.\s+|[-*>#]+\s*)+/, "")
        .replace(/\*\*|__/g, "")
        .trim(),
    )
    .filter((s) => s.length > 40 && s.length < 220 && !/^(in short:\s*)?these notes cover/i.test(s));
  if (!lines.length) return null;
  // Step through the lines in turn, so the same one doesn't come back a few cards later.
  const start = [...nb.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return { kind: "fact", key: `fa-${nb.id}-${n}`, nbId: nb.id, topic: nb.title, text: lines[(start + Math.floor(n / 9)) % lines.length] };
}

type Entry = { type: "link"; nbId: string; mapId: string; id: string; fresh: boolean } | { type: "card" | "quiz"; nbId: string; id: string; fresh: boolean };

/** Take turns between lists, so no kind of card waits behind all of another. */
function interleave<T>(...lists: T[][]): T[] {
  const out: T[] = [];
  for (let i = 0; i < Math.max(0, ...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i] !== undefined) out.push(l[i]);
  return out;
}

/**
 * The next `count` cards. `seen` holds items already shown this sitting (they go to the back of the line).
 * Order: everything due (quiz questions, flashcards, connections, misconceptions), today's new material,
 * then whatever is remembered least, with a line from the notes every so often.
 */
export function buildFeed(notebooks: Notebook[], profile: Pick<Profile, "dailyNew">, opts: { seed: number; count: number; offset: number; seen: Set<string>; now?: Date }): FeedCard[] {
  const now = opts.now ?? new Date();
  const rand = rng(opts.seed + opts.offset * 7919);
  const byId = new Map(notebooks.map((n) => [n.id, n]));
  const myths = dueMyths(notebooks, now);
  const link = (d: { notebookId: string; mapId: string; linkId: string }, fresh: boolean): Entry => ({ type: "link", nbId: d.notebookId, mapId: d.mapId, id: d.linkId, fresh });
  const byMemory = <T extends { id: string; card: StoredCard | null }>(type: "card" | "quiz", xs: { nb: Notebook; x: T }[]): Entry[] =>
    xs
      .map((e) => ({ ...e, r: retrievability(e.x.card, now) + rand() * 0.15 }))
      .sort((a, b) => a.r - b.r)
      .map((e) => ({ type, nbId: e.nb.id, id: e.x.id, fresh: false }));

  // Due: most forgotten first within each kind.
  const dueL = dueLinks(notebooks, now).flatMap((d) => (d.kind === "link" ? [link(d, false)] : []));
  // Notebooks take turns, so one big subject doesn't fill the first stretch (mixing subjects helps them stick).
  const dueC = interleave(
    ...notebooks.map((nb) =>
      byMemory(
        "card",
        dueCards(nb, now).map((x) => ({ nb, x })),
      ),
    ),
  );
  const dueQ = interleave(
    ...notebooks.map((nb) =>
      byMemory(
        "quiz",
        dueQuiz(nb, now).map((x) => ({ nb, x })),
      ),
    ),
  );
  // New: a few of each per notebook per sitting, the notebooks taking turns.
  const freshL = newLinks(notebooks, now)
    .slice(0, Math.max(5, profile.dailyNew ?? 10))
    .flatMap((d) => (d.kind === "link" ? [link(d, true)] : []));
  const freshC = interleave(
    ...notebooks.map((nb) =>
      newCards(nb)
        .slice(0, NEW_CARDS_PER_SESSION)
        .map((x): Entry => ({ type: "card", nbId: nb.id, id: x.id, fresh: true })),
    ),
  );
  const freshQ = interleave(
    ...notebooks.map((nb) =>
      newQuiz(nb)
        .slice(0, NEW_CARDS_PER_SESSION)
        .map((x): Entry => ({ type: "quiz", nbId: nb.id, id: x.id, fresh: true })),
    ),
  );
  // Everything else, weakest first, so practice never runs dry.
  const taken = new Set([...dueC, ...dueQ].map((e) => e.id));
  const restL: { e: Entry; r: number }[] = [];
  for (const nb of notebooks)
    for (const map of nb.maps)
      for (const l of map.links) if (!isGhost(l) && l.card) restL.push({ e: { type: "link", nbId: nb.id, mapId: map.id, id: l.id, fresh: false }, r: retrievability(l.card, now) + rand() * 0.15 });
  const restC = byMemory(
    "card",
    notebooks.flatMap((nb) => (nb.flashcards ?? []).filter((c) => c.card && !taken.has(c.id)).map((x) => ({ nb, x }))),
  );
  const restQ = byMemory(
    "quiz",
    notebooks.flatMap((nb) => (nb.quiz ?? []).filter((q) => q.card && !taken.has(q.id)).map((x) => ({ nb, x }))),
  );

  const queue = [
    ...interleave(dueQ, dueC, dueL),
    ...interleave(freshQ, freshC, freshL),
    ...interleave(
      restQ,
      restC,
      restL.sort((a, b) => a.r - b.r).map((x) => x.e),
    ),
  ];
  // Unseen first; once everything has been seen, go round again.
  const unseen = queue.filter((q) => !opts.seen.has(q.id));
  const order = [...new Map([...unseen, ...queue].map((q) => [q.id, q])).values()];

  const out: FeedCard[] = [];
  const used = new Set<string>();
  const recent: string[] = [];
  let mythAt = 0;
  for (let i = 0; out.length < opts.count && order.length; ) {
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
    if (n > 0 && n % 9 === 8 && out[out.length - 1]?.kind !== "fact") {
      const nb = notebooks[Math.floor(rand() * notebooks.length)];
      const f = nb && factCard(nb, n);
      if (f) {
        out.push(f);
        continue;
      }
    }
    if (i > opts.count * 4) break; // nothing usable left
    const q = order[i++ % order.length];
    const nb = byId.get(q.nbId);
    // Not the same term as one of the last few cards: the earlier card would give this one away.
    const term = nb && termOfEntry(nb, q);
    if (term && recent.includes(term) && i < order.length) {
      order.push(q);
      continue;
    }
    // Something met before (this batch or earlier) is no longer new.
    const fresh = q.fresh && !opts.seen.has(q.id) && !used.has(q.id);
    used.add(q.id);
    if (!nb) continue;
    if (q.type === "quiz") {
      const x = nb.quiz?.find((y) => y.id === q.id);
      if (x && x.options.length >= 2 && x.answer < x.options.length)
        out.push({
          kind: "quick",
          key: `qz-${x.id}-${n}`,
          nbId: nb.id,
          topic: nb.title,
          itemId: x.id,
          q: { kind: "choice", key: `q-${x.id}`, nbId: nb.id, id: x.id, topic: nb.title, question: x.question, options: x.options, answer: x.answer, why: x.why, fresh },
        });
    } else if (q.type === "card") {
      const c = nb.flashcards?.find((y) => y.id === q.id);
      if (!c) continue;
      // A term met before is typed from its meaning about half the time; new cards are shown to flip first.
      if (!fresh && typable(c) && rand() < 0.55)
        out.push({
          kind: "quick",
          key: `ty-${c.id}-${n}`,
          nbId: nb.id,
          topic: nb.title,
          itemId: c.id,
          q: { kind: "type", key: `c-${c.id}`, nbId: nb.id, id: c.id, topic: nb.title, prompt: maskTerm(c.back, c.front), answer: c.front.trim(), fresh },
        });
      else out.push({ kind: "card", key: `sc-${c.id}-${n}`, nbId: nb.id, topic: nb.title, cardId: c.id, front: c.front, back: c.back, fresh });
    } else if (q.type === "link") {
      const map = nb.maps.find((m) => m.id === q.mapId);
      const l = map?.links.find((x) => x.id === q.id);
      const card = map && l ? linkCard(nb, map, l, rand, n, fresh) : null;
      if (card) out.push(card);
    }
    if (term) recent.splice(0, recent.length, ...[...recent, term].slice(-3));
  }
  return spaceOut(out);
}

/** The idea a card asks about, so two cards on the same idea aren't shown back to back. */
function conceptOf(c: FeedCard): string | null {
  const k = (x: string | undefined) =>
    x
      ? x
          .trim()
          .toLowerCase()
          .replace(/^(the|a|an)\s+/, "")
      : null;
  if (c.kind === "quick") {
    if (c.q.kind === "type") return k(c.q.answer);
    if (c.q.kind === "choice") return k(c.q.question.match(/^What does [“"](.+?)[”"] mean\?$/)?.[1] ?? c.q.options[c.q.answer]);
    return null;
  }
  if (c.kind === "card") return k(c.front);
  if (c.kind === "which") return k(c.answer);
  if (c.kind === "flip") return k(c.a);
  if (c.kind === "fact") return k(c.text.match(/^([^:]{1,40}):\s/)?.[1]);
  return null;
}

/** Reorder so the same idea comes back no sooner than `gap` cards later, where another card can go between. */
export function spaceOut(cards: FeedCard[], gap = 3): FeedCard[] {
  const left = [...cards];
  const out: FeedCard[] = [];
  while (left.length) {
    const recent = new Set(out.slice(-gap).map(conceptOf).filter(Boolean));
    const i = left.findIndex((c) => !recent.has(conceptOf(c)));
    out.push(...left.splice(i < 0 ? 0 : i, 1));
  }
  return out;
}

/** The term a feed entry asks about (null for links). */
function termOfEntry(nb: Notebook, e: Entry): string | null {
  if (e.type === "card") {
    const c = nb.flashcards?.find((y) => y.id === e.id);
    return c ? termKey(nb.id, c.front.replace(/[?:]+$/, "")) : null;
  }
  if (e.type === "quiz") {
    const x = nb.quiz?.find((y) => y.id === e.id);
    return x ? aboutKey({ kind: "choice", key: `q-${x.id}`, nbId: nb.id, id: x.id, topic: "", question: x.question, options: x.options, answer: x.answer, why: x.why, fresh: false }) : null;
  }
  return null;
}

/** What a feed card is about, for remembering it was shown. */
export function feedItemId(c: FeedCard): string | null {
  return "linkId" in c ? c.linkId : c.kind === "card" ? c.cardId : c.kind === "quick" ? c.itemId : null;
}
