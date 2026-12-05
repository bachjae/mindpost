// Pure helpers that create and update notebooks.
import type { TaskOut } from "./ai/schemas";
import { schedule, conceptMastery, fitToExam, LIT_THRESHOLD } from "./srs";
import {
  isGhost,
  linkVerb,
  type Concept,
  type ConceptMap,
  type LinkRecord,
  type LinkType,
  type Myth,
  type Notebook,
  type QuizCard,
  type Rating,
  type SourceInfo,
  type SourceKind,
  type StudyCard,
  type SuggestedLink,
} from "./types";
import { uid } from "./util";
import { tidyMap } from "./layout";
import { guideSource } from "./studyGuide";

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

export function mapsFromExtract(out: TaskOut<"extract">): ConceptMap[] {
  return out.maps.map((m) => {
    const seen = new Set<string>();
    const unique = m.concepts.filter((c) => {
      const k = c.label.trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const concepts: Concept[] = layoutConcepts(unique).map((c) => ({
      id: uid(8),
      label: c.label.trim().slice(0, 60),
      description: c.description,
      sourceQuote: c.sourceQuote,
      x: c.x,
      y: c.y,
    }));
    const byLabel = new Map(concepts.map((c) => [c.label.toLowerCase(), c.id]));
    const map: ConceptMap = { id: uid(8), title: m.title, concepts, links: [] };
    return tidyMap(
      withGhostLinks(
        map,
        (m.links ?? []).map((l) => ({ source: byLabel.get(l.from.trim().toLowerCase()) ?? "", target: byLabel.get(l.to.trim().toLowerCase()) ?? "", type: l.type })),
      ),
    );
  });
}

/** Add Memo's proposed links as ghost links, skipping bad ids, self-links and pairs already linked. */
export function withGhostLinks(map: ConceptMap, proposed: SuggestedLink[]): ConceptMap {
  const ids = new Set(map.concepts.map((c) => c.id));
  const links = [...map.links];
  for (const p of proposed) {
    if (!ids.has(p.source) || !ids.has(p.target) || p.source === p.target) continue;
    if (links.some((l) => (l.source === p.source && l.target === p.target) || (l.source === p.target && l.target === p.source))) continue;
    links.push({ ...newLink(p.source, p.target, p.type), status: "ghost" });
  }
  return { ...map, links, suggestions: undefined };
}

/** A card front an older generator garbled: "What does mitochondrion is the organelle that produce?" */
export const garbledFront = (front: string) => /^What does (?:\S+\s){1,3}(?:is|are|was|were) (?:the|an?)\b/i.test(front.trim());

/** Bring older saved notebooks up to date (flashcard "suggestions" became ghost links; garbled cards dropped). */
export function normalizeNotebook(nb: Notebook): Notebook {
  let out = nb;
  if (out.flashcards?.some((c) => garbledFront(c.front))) out = { ...out, flashcards: out.flashcards.filter((c) => !garbledFront(c.front)) };
  // Gap-fills cut from the overview line ("These notes cover ____, …") or a "Term: meaning" line ask nothing new.
  const weakGap = (q: string) => /^Fill the gap: ["“](these notes cover|____:)/i.test(q);
  if (out.quiz?.some((q) => weakGap(q.question))) out = { ...out, quiz: out.quiz.filter((q) => !weakGap(q.question)) };
  if (!out.maps.some((m) => m.suggestions?.length)) return out;
  return { ...out, maps: out.maps.map((m) => (m.suggestions?.length ? withGhostLinks(m, m.suggestions) : m)) };
}

export interface Flashcard {
  term: string;
  definition: string;
}

/** Flashcards become concepts (term) with descriptions (definition), in maps of up to 12. */
export function notebookFromFlashcards(title: string, cards: Flashcard[], kind: SourceKind): Notebook {
  const nb = emptyNotebook(title);
  const clean = cards.filter((c) => c.term.trim() && c.definition.trim());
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

/** What a card asks, for spotting doubles: "What is evaporation?", "Define Evaporation" and "Evaporation" are one card. */
export function cardKey(front: string): string {
  return front
    .trim()
    .toLowerCase()
    .replace(/^(what (is|are)|define|explain|describe)\s+/, "")
    .replace(/^(the|an?)\s+/, "")
    .replace(/[?.!\s]+$/, "");
}

/** Turn AI flashcards into scheduled study cards (blank and duplicate fronts dropped). */
export function studyCards(cards: { front: string; back: string }[], max = 40): StudyCard[] {
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const out: StudyCard[] = [];
  for (const c of cards) {
    const front = c.front.trim().slice(0, 300);
    const back = c.back.trim().slice(0, 1000);
    const key = cardKey(front);
    if (!front || !back || seen.has(key) || garbledFront(front)) continue;
    seen.add(key);
    out.push({ id: uid(8), front, back, card: null, createdAt: now });
    if (out.length >= max) break;
  }
  return out;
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
export function applyLinkReview(nb: Notebook, mapId: string, linkId: string, r: { rating: Rating; hintsUsed: number; revealed: boolean }): { nb: Notebook; starsLit: number } {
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
export function addMyth(nb: Notebook, m: { title: string; statement: string; correction: string }, conceptIds: string[], mapId?: string): { nb: Notebook; myth: Myth } | null {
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

/** Remember the question Memo asked, so the next one is different. */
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

/** The notes' own heading, when the first line looks like one (short, no full stop). Skips "Slide 1:" markers. */
export function headingOf(notes: string): string {
  const line = notes
    .split("\n")
    .map((l) =>
      l
        .replace(/^#+\s*/, "")
        .replace(/^slide \d+:?\s*$/i, "")
        .trim(),
    )
    .find(Boolean);
  if (!line) return "";
  const words = line.split(/\s+/).length;
  return line.length >= 3 && line.length <= 70 && words <= 10 && !/[.!?,;:]$/.test(line) ? line : "";
}

/** The text the AI works from: the study guide when there is one (it is cleaner than a raw transcript), else the source. */
export function studyText(nb: Pick<Notebook, "notes" | "guide">): string {
  return nb.guide?.trim() ? guideSource(nb.guide) : nb.notes;
}

/** Turn AI multiple-choice questions into scheduled quiz cards (duplicates dropped, options shuffled). */
export function quizCards(list: { question: string; options: string[]; answer: number; why: string }[], have: QuizCard[] = [], max = 60): QuizCard[] {
  const seen = new Set(have.map((q) => q.question.trim().toLowerCase()));
  const now = new Date().toISOString();
  const out: QuizCard[] = [];
  for (const q of list) {
    const key = q.question.trim().toLowerCase();
    if (!key || seen.has(key) || q.options.length < 2 || q.answer >= q.options.length) continue;
    seen.add(key);
    // Models put the right answer first far too often: the options are dealt out again, the same way each time for a
    // given question (so tests and re-imports agree), and the answer follows its option.
    const options = q.options.map((o) => o.trim().slice(0, 200));
    const right = options[q.answer];
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    for (let i = options.length - 1; i > 0; i--) {
      h ^= h << 13;
      h ^= h >>> 17;
      h ^= h << 5;
      const j = (h >>> 0) % (i + 1);
      [options[i], options[j]] = [options[j], options[i]];
    }
    out.push({ id: uid(8), question: q.question.trim().slice(0, 400), options, answer: options.indexOf(right), why: q.why.trim().slice(0, 500), card: null, createdAt: now });
    if (have.length + out.length >= max) break;
  }
  return out;
}

/** Add flashcards to a notebook, skipping fronts it already has. */
export function addStudyCards(nb: Notebook, cards: { front: string; back: string }[], max = 80): Notebook {
  const have = nb.flashcards ?? [];
  const seen = new Set(have.map((c) => cardKey(c.front)));
  const fresh = studyCards(
    cards.filter((c) => !seen.has(cardKey(c.front))),
    Math.max(0, max - have.length),
  );
  return fresh.length ? { ...nb, flashcards: [...have, ...fresh] } : nb;
}
