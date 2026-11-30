// Works out what the student just pasted, so one box takes anything: a topic to learn, a lecture
// written down by a machine, their own notes, or a flashcard export.
import type { Flashcard } from "@/lib/notebook";
import { parseQuizlet } from "./quizlet";

export type SourceGuess = "empty" | "topic" | "cards" | "transcript" | "notes";

export interface Detected {
  kind: SourceGuess;
  /** Flashcards found (kind "cards"). */
  cards: Flashcard[];
  words: number;
}

const FILLER = /\b(um+|uh+|erm+|you know|i mean|okay so|ok so|so yeah|alright|all right|gonna|kind of|sort of|you guys|let's|today we|last time|next week|right\?)\b/gi;

/** A flashcard export: nearly every line is "term <tab> definition" (Quizlet's own format). */
function tabbedCards(text: string): Flashcard[] {
  const lines = text.split("\n").filter((l) => l.trim());
  if (lines.length < 2) return [];
  const tabbed = lines.filter((l) => /\S\t+\S/.test(l));
  return tabbed.length / lines.length >= 0.8 ? parseQuizlet(tabbed.join("\n"), { termSep: "\t", cardSep: "\n" }) : [];
}

export function detectSource(raw: string): Detected {
  const text = raw.replace(/\r\n?/g, "\n").trim();
  const words = text ? text.split(/\s+/).length : 0;
  if (text.length < 3) return { kind: "empty", cards: [], words };

  const cards = tabbedCards(text);
  if (cards.length >= 2) return { kind: "cards", cards, words };

  const lines = text.split("\n").filter((l) => l.trim());
  // One short line with nothing explained in it: a thing to learn, not notes about it.
  if (lines.length === 1 && words <= 25 && text.length <= 200 && (/\?$/.test(text) || !/[.!;:]\s+\S/.test(text))) return { kind: "topic", cards: [], words };

  // Speech written down: long runs of text with no layout, and the way people talk.
  const marked = lines.filter((l) => /^\s*(#+\s|[-*•]\s|\d+[.)]\s)|^[^.!?]{2,48}:\s/.test(l)).length;
  const longLines = lines.filter((l) => l.length > 300).length;
  const filler = (text.match(FILLER) ?? []).length;
  const sentenceEnds = (text.match(/[.!?](\s|$)/g) ?? []).length;
  if (words >= 80 && marked / lines.length < 0.2) {
    const spoken = filler / words > 0.012; // more than a filler every ~80 words
    const unbroken = longLines / lines.length >= 0.5 || words / Math.max(1, sentenceEnds) > 45; // walls of text, or hardly any full stops
    if (spoken || (unbroken && filler >= 2) || words / Math.max(1, sentenceEnds) > 60) return { kind: "transcript", cards: [], words };
  }
  return { kind: "notes", cards: [], words };
}

export const GUESS_LABEL: Record<Exclude<SourceGuess, "empty">, string> = {
  topic: "A topic to learn",
  cards: "Flashcards",
  transcript: "A lecture or recording",
  notes: "Notes",
};
