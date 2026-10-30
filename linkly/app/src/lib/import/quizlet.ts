import type { Flashcard } from "@/lib/notebook";

const MAX_CARDS = 500;

function clean(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function parseQuizlet(
  text: string,
  opts?: { termSep?: string; cardSep?: string },
): Flashcard[] {
  const src = (text ?? "").replace(/\r\n?/g, "\n").trim();
  if (!src) return [];

  const cardSep = opts?.cardSep ?? (src.includes("\n") ? "\n" : src.includes(";") ? ";" : "\n");
  const chunks = src.split(cardSep).map((c) => c.trim()).filter(Boolean);

  let termSep = opts?.termSep;
  if (!termSep) {
    const candidates = ["\t", " - ", ":", ","];
    termSep = candidates.find((s) => chunks.some((c) => c.includes(s))) ?? "\t";
  }

  const cards: Flashcard[] = [];
  for (const chunk of chunks) {
    const idx = chunk.indexOf(termSep);
    if (idx <= 0) continue;
    const term = clean(chunk.slice(0, idx));
    const definition = clean(chunk.slice(idx + termSep.length));
    if (!term || !definition) continue;
    cards.push({ term, definition });
    if (cards.length >= MAX_CARDS) break;
  }
  return cards;
}
