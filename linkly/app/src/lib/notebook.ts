// Pure helpers that create and update notebooks.
import type { TaskOut } from "./ai/schemas";
import { schedule, conceptMastery, fitToExam, LIT_THRESHOLD } from "./srs";
import { isGhost, linkVerb, type Concept, type ConceptMap, type LinkRecord, type LinkType, type Myth, type Notebook, type Rating, type SourceInfo, type SourceKind, type SuggestedLink } from "./types";
import { uid } from "./util";
import { tidyMap } from "./layout";
import { findQuote, guessTitle, isJunkLabel, noteSentences, quoteInNotes, sameLabel } from "./notes";

export const MAX_NOTES_CHARS = 200_000;

export function emptyNotebook(title: string): Notebook {
  const now = new Date().toISOString();
  return { id: uid(), title, createdAt: now, updatedAt: now, notes: "", sources: [], maps: [], myths: [], wrongAnswers: [] };
}

export function sourceInfo(kind: SourceKind, name: string, text: string): SourceInfo {
  return { id: uid(8), kind, name, chars: text.length, addedAt: new Date().toISOString() };
}

/** Place concepts in a loose grid so the student has room to draw links. */
export function layoutConcepts<T extends { label: string }>(items: T[], width = 900): (T & { x: number; y: number })[] {
  const cols = items.length <= 4 ? 2 : items.length <= 9 ? 3 : 4;
  const colW = width / cols;
  return items.map((it, i) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const jitter = ((i * 37) % 40) - 20;
    return { ...it, x: Math.round(c * colW + 40 + (r % 2 ? colW / 3 : 0)), y: Math.round(r * 150 + 40 + jitter) };
  });
}

const MEMBERSHIP = new Set<LinkType>(["is_part_of", "is_a", "example_of"]);
const MAX_MAP = 12;

type RawMap = TaskOut<"extract">["maps"][number];

/** Drop junk and duplicate ideas, then fold maps that are too small to study into a neighbour. */
function cleanRawMaps(maps: RawMap[]): RawMap[] {
  const cleaned = maps.map((m) => {
    const concepts: RawMap["concepts"] = [];
    for (const c of m.concepts) {
      const label = c.label.trim().replace(/\s+/g, " ");
      if (!label || isJunkLabel(label) || concepts.some((x) => sameLabel(x.label, label))) continue;
      concepts.push({ ...c, label });
    }
    return { ...m, concepts, links: m.links ?? [] };
  });
  const merged: RawMap[] = [];
  for (const m of cleaned) {
    if (!m.concepts.length) continue;
    const prev = merged[merged.length - 1];
    const small = m.concepts.length < 4 || (prev && prev.concepts.length < 4);
    if (prev && small && prev.concepts.length + m.concepts.length <= MAX_MAP) {
      const extra = m.concepts.filter((c) => !prev.concepts.some((x) => sameLabel(x.label, c.label)));
      merged[merged.length - 1] = {
        // The bigger half names the merged map.
        title: prev.concepts.length >= m.concepts.length ? prev.title : m.title,
        concepts: [...prev.concepts, ...extra],
        links: [...prev.links, ...m.links],
      };
    } else merged.push(m);
  }
  return merged.filter((m) => m.concepts.length >= 2);
}

/**
 * Model output → concept maps. Everything the model says is checked against the notes:
 * titles, course names and admin lines never become ideas, quotes must really be in the notes,
 * links must join two real ideas, and the overall topic doesn't get linked to everything.
 */
export function mapsFromExtract(out: TaskOut<"extract">, notes = ""): ConceptMap[] {
  const sentences = notes ? noteSentences(notes) : [];
  const raw = cleanRawMaps(out.maps);
  const topicNames = [out.title, notes ? guessTitle(notes) : ""].filter(Boolean);
  return raw.map((m) => {
    const title = raw.length === 1 && m.concepts.length !== out.maps[0]?.concepts.length && out.title ? out.title : m.title;
    const concepts: Concept[] = layoutConcepts(m.concepts).map((c) => ({
      id: uid(8),
      label: c.label.slice(0, 60),
      description: c.description,
      sourceQuote: notes ? (c.sourceQuote && quoteInNotes(notes, c.sourceQuote) ? c.sourceQuote : findQuote(notes, c.label, sentences)) : c.sourceQuote,
      x: c.x,
      y: c.y,
    }));
    const idOf = (label: string) => concepts.find((c) => sameLabel(c.label, label))?.id ?? "";
    let proposed = m.links
      .map((l) => ({ source: idOf(l.from), target: idOf(l.to), type: l.type, why: l.why }))
      .filter((l) => l.source && l.target && l.source !== l.target);
    // The overall topic ("Cell respiration") would otherwise be linked to every idea in its own notes.
    const topicIds = new Set(concepts.filter((c) => [...topicNames, m.title].some((t) => sameLabel(t, c.label))).map((c) => c.id));
    if (topicIds.size) {
      const touches = (l: SuggestedLink) => topicIds.has(l.source) || topicIds.has(l.target);
      const degree = (id: string) => proposed.filter((l) => l.source === id || l.target === id).length;
      // "X is part of <topic>" adds nothing when X is already linked to something specific.
      proposed = proposed.filter((l) => !(touches(l) && MEMBERSHIP.has(l.type) && degree(topicIds.has(l.source) ? l.target : l.source) > 1));
      let kept = 0;
      proposed = proposed.filter((l) => !touches(l) || ++kept <= 2);
    }
    return tidyMap(withGhostLinks({ id: uid(8), title: title || "Key ideas", concepts, links: [] }, proposed));
  });
}

/** Add Lin's proposed links as ghost links, skipping bad ids, self-links and pairs already linked. */
export function withGhostLinks(map: ConceptMap, proposed: SuggestedLink[]): ConceptMap {
  const ids = new Set(map.concepts.map((c) => c.id));
  const links = [...map.links];
  for (const p of proposed) {
    if (!ids.has(p.source) || !ids.has(p.target) || p.source === p.target) continue;
    if (links.some((l) => (l.source === p.source && l.target === p.target) || (l.source === p.target && l.target === p.source))) continue;
    const reason = p.why?.trim().slice(0, 300);
    links.push({ ...newLink(p.source, p.target, p.type), status: "ghost", ...(reason ? { reason } : {}) });
  }
  return { ...map, links, suggestions: undefined };
}

/** Bring older saved notebooks up to date (flashcard "suggestions" became ghost links). */
export function normalizeNotebook(nb: Notebook): Notebook {
  if (!nb.maps.some((m) => m.suggestions?.length)) return nb;
  return { ...nb, maps: nb.maps.map((m) => (m.suggestions?.length ? withGhostLinks(m, m.suggestions) : m)) };
}

export interface Flashcard {
  term: string;
  definition: string;
}

/** Flashcards become concepts (term) with descriptions (definition), in maps of up to 12. */
export function notebookFromFlashcards(title: string, cards: Flashcard[], kind: SourceKind): Notebook {
  const nb = emptyNotebook(title);
  const clean = cards.filter((c) => c.term.trim() && c.definition.trim()).slice(0, 240);
  nb.notes = clean.map((c) => `${c.term.trim()}: ${c.definition.trim()}`).join("\n");
  nb.sources = [sourceInfo(kind, title, nb.notes)];
  const perMap = 12;
  for (let i = 0; i < clean.length; i += perMap) {
    const chunk = clean.slice(i, i + perMap);
    const concepts = layoutConcepts(chunk.map((c) => ({ label: c.term.trim().slice(0, 60), description: c.definition.trim() }))).map((c) => ({
      id: uid(8),
      label: c.label,
      description: c.description,
      sourceQuote: c.description.split(/\s+/).slice(0, 20).join(" "),
      x: c.x,
      y: c.y,
    }));
    nb.maps.push({ id: uid(8), title: clean.length > perMap ? `Set ${i / perMap + 1}` : title, concepts, links: [] });
  }
  return nb;
}

export function newLink(source: string, target: string, type: LinkType, explanation?: string): LinkRecord {
  return { id: uid(8), source, target, type, explanation: explanation?.trim() || undefined, card: null, history: [], createdAt: new Date().toISOString() };
}

export function updateMap(nb: Notebook, mapId: string, fn: (m: ConceptMap) => ConceptMap): Notebook {
  return { ...nb, maps: nb.maps.map((m) => (m.id === mapId ? fn(m) : m)) };
}

export function findLink(nb: Notebook, linkId: string): { map: ConceptMap; link: LinkRecord } | null {
  for (const map of nb.maps) {
    const link = map.links.find((l) => l.id === linkId);
    if (link) return { map, link };
  }
  return null;
}

export function conceptById(map: ConceptMap, id: string): Concept | undefined {
  return map.concepts.find((c) => c.id === id);
}

/** Apply a review result to a link. Returns the notebook and how many stars became lit. */
export function applyLinkReview(
  nb: Notebook,
  mapId: string,
  linkId: string,
  r: { rating: Rating; hintsUsed: number; revealed: boolean },
): { nb: Notebook; starsLit: number } {
  const map = nb.maps.find((m) => m.id === mapId);
  if (!map) return { nb, starsLit: 0 };
  const link = map.links.find((l) => l.id === linkId);
  if (!link) return { nb, starsLit: 0 };
  const touched = [link.source, link.target];
  const before = touched.map((c) => conceptMastery(map, c) >= LIT_THRESHOLD);
  const now = new Date();
  const updatedLink: LinkRecord = {
    ...link,
    // Explaining (or being shown) a ghost link makes it the student's own.
    status: "real",
    card: fitToExam(schedule(link.card, r.rating, now), nb.examDate, now),
    history: [...link.history, { at: now.toISOString(), rating: r.rating, hintsUsed: r.hintsUsed, revealed: r.revealed }].slice(-12),
  };
  const newMap = { ...map, links: map.links.map((l) => (l.id === linkId ? updatedLink : l)) };
  const after = touched.map((c) => conceptMastery(newMap, c, now) >= LIT_THRESHOLD);
  const starsLit = after.filter((a, i) => a && !before[i]).length;
  return { nb: { ...nb, maps: nb.maps.map((m) => (m.id === mapId ? newMap : m)) }, starsLit };
}

export function addWrongAnswer(nb: Notebook, linkId: string, question: string, answer: string): Notebook {
  return { ...nb, wrongAnswers: [...nb.wrongAnswers, { at: new Date().toISOString(), linkId, question, answer }].slice(-20) };
}

/** Add a myth card unless a similar one already exists. Returns null if duplicate. */
export function addMyth(
  nb: Notebook,
  m: { title: string; statement: string; correction: string },
  conceptIds: string[],
  mapId?: string,
): { nb: Notebook; myth: Myth } | null {
  const key = m.title.trim().toLowerCase();
  if (nb.myths.some((x) => x.status === "active" && x.title.trim().toLowerCase() === key)) return null;
  const myth: Myth = {
    id: uid(8),
    title: m.title.slice(0, 80),
    statement: m.statement.slice(0, 300),
    correction: m.correction.slice(0, 400),
    conceptIds,
    mapId,
    status: "active",
    bustCount: 0,
    card: null,
    createdAt: new Date().toISOString(),
  };
  return { nb: { ...nb, myths: [...nb.myths, myth] }, myth };
}

/** Busting a myth needs 2 correct explanations on different days. */
export function applyMythReview(nb: Notebook, mythId: string, correct: boolean): { nb: Notebook; busted: boolean } {
  let busted = false;
  const now = new Date();
  const myths = nb.myths.map((m) => {
    if (m.id !== mythId) return m;
    const lastDay = m.card?.last_review?.slice(0, 10);
    const sameDay = lastDay === now.toISOString().slice(0, 10);
    const bustCount = correct ? (sameDay && m.bustCount > 0 ? m.bustCount : m.bustCount + 1) : 0;
    const status = bustCount >= 2 ? "busted" : "active";
    if (status === "busted") busted = true;
    return { ...m, bustCount, status, card: schedule(m.card, correct ? 3 : 1, now) } as Myth;
  });
  return { nb: { ...nb, myths }, busted };
}

/** Set or clear the exam date. Reviews already scheduled after the exam move to the evening before. */
export function setExamDate(nb: Notebook, date: string | undefined, now = new Date()): Notebook {
  const examDate = date || undefined;
  return {
    ...nb,
    examDate,
    maps: nb.maps.map((m) => ({ ...m, links: m.links.map((l) => (l.card ? { ...l, card: fitToExam(l.card, examDate, now) } : l)) })),
  };
}

/** Remember the question Lin asked, so the next one is different. */
export function recordAsked(nb: Notebook, mapId: string, linkId: string, question: string): Notebook {
  return updateMap(nb, mapId, (m) => ({
    ...m,
    links: m.links.map((l) => (l.id === linkId ? { ...l, asked: [...(l.asked ?? []), question].slice(-8) } : l)),
  }));
}

export function removeLink(nb: Notebook, mapId: string, linkId: string): Notebook {
  return updateMap(nb, mapId, (m) => ({ ...m, links: m.links.filter((l) => l.id !== linkId) }));
}

/** Other links in the same map, written out, for compare / what-if questions. */
export function relatedStatements(map: ConceptMap, linkId: string, max = 4): string[] {
  const link = map.links.find((l) => l.id === linkId);
  if (!link) return [];
  const label = (id: string) => map.concepts.find((c) => c.id === id)?.label ?? "";
  return map.links
    .filter((l) => l.id !== linkId && !isGhost(l) && [l.source, l.target].some((c) => c === link.source || c === link.target))
    .slice(0, max)
    .map((l) => `${label(l.source)} ${linkVerb(l.type)} ${label(l.target)}`);
}


/** Copy of a notebook for sharing: maps + notes, no progress, myths, or answers. */
export function shareableCopy(nb: Notebook): Notebook {
  return {
    ...nb,
    maps: nb.maps.map((m) => ({ ...m, links: m.links.map((l) => ({ ...l, card: null, history: [], asked: undefined })), suggestions: undefined })),
    myths: [],
    summary: undefined,
    wrongAnswers: [],
    isDemo: false,
  };
}

/** Import a shared notebook as the student's own fresh copy. */
export function copyAsNew(nb: Notebook): Notebook {
  const now = new Date().toISOString();
  return {
    ...shareableCopy(nb),
    id: uid(),
    createdAt: now,
    updatedAt: now,
    sources: [...nb.sources, sourceInfo("share", `Copied from "${nb.title}"`, "")],
  };
}
