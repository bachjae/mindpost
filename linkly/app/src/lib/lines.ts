// Transit-map colors. Every notebook is a metro line with its own color and letter,
// and on a concept map the line color says what kind of link it is.
import type { LinkType, Notebook } from "./types";

export const LINE_COLORS = [
  { id: "green", color: "var(--line-green)", ink: "#ffffff" },
  { id: "blue", color: "var(--line-blue)", ink: "#ffffff" },
  { id: "red", color: "var(--line-red)", ink: "#ffffff" },
  { id: "yellow", color: "var(--line-yellow)", ink: "#111418" },
  { id: "purple", color: "var(--line-purple)", ink: "#ffffff" },
  { id: "orange", color: "var(--line-orange)", ink: "#111418" },
] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface Line {
  color: string;
  ink: string; // text color on top of the line color
  letter: string;
}

/** A notebook's line: its assigned color (or one from its id), letter from its subject (or title). */
export function notebookLine(nb: Pick<Notebook, "id" | "title" | "subject" | "lineColor">): Line {
  const c = LINE_COLORS[(nb.lineColor ?? hash(nb.id)) % LINE_COLORS.length];
  const letter = ((nb.subject && nb.subject !== "General" ? nb.subject : nb.title).trim()[0] ?? "L").toUpperCase();
  return { color: c.color, ink: c.ink, letter };
}

/** Links are grouped into four lines by what they mean. */
export const LINK_LINES = {
  cause: { name: "Cause and effect", color: "var(--line-red)", types: ["causes", "leads_to", "produces", "requires"] as LinkType[] },
  structure: { name: "Part or type", color: "var(--line-blue)", types: ["is_part_of", "is_a", "example_of"] as LinkType[] },
  trend: { name: "Goes up or down", color: "var(--line-yellow)", types: ["increases", "decreases"] as LinkType[] },
  relation: { name: "Similar, opposite or use", color: "var(--line-green)", types: ["similar_to", "opposite_of", "used_for"] as LinkType[] },
};

export function linkLine(type: LinkType) {
  return Object.values(LINK_LINES).find((l) => l.types.includes(type)) ?? LINK_LINES.cause;
}

/** The least-used line color among these notebooks (ties: the first in the palette). */
export function nextLineColor(notebooks: Pick<Notebook, "lineColor">[]): number {
  const used = LINE_COLORS.map((_, i) => notebooks.filter((n) => n.lineColor === i).length);
  const min = Math.min(...used);
  return used.indexOf(min);
}

/** Give every notebook without a color one, oldest first, so colors stay distinct. */
export function assignLineColors<T extends Pick<Notebook, "lineColor" | "createdAt">>(notebooks: T[]): T[] {
  if (notebooks.every((n) => n.lineColor !== undefined)) return notebooks;
  const done: T[] = notebooks.filter((n) => n.lineColor !== undefined);
  const order = [...notebooks].filter((n) => n.lineColor === undefined).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const assigned = new Map<T, number>();
  for (const n of order) {
    const c = nextLineColor([...done, ...[...assigned.entries()].map(([, v]) => ({ lineColor: v }))]);
    assigned.set(n, c);
  }
  return notebooks.map((n) => (assigned.has(n) ? { ...n, lineColor: assigned.get(n) } : n));
}
