// Hints nudge toward the answer without giving it away.
const HINT_SKIP = new Set("the and that this with from into they them their when then than which what about also have has had will would there these those because while over under each some more most very just like does done make made used uses using turns turn".split(" "));

/** A nudge, not the answer: up to three key words from the notes that don't name the two ideas. */
export function hintFor(a: string, b: string, text: string): string {
  const named = new Set(`${a} ${b}`.toLowerCase().split(/\W+/));
  const seen = new Set<string>();
  const cues: string[] = [];
  for (const w of text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []) {
    if (named.has(w) || HINT_SKIP.has(w) || seen.has(w)) continue;
    seen.add(w);
    cues.push(w);
    if (cues.length === 3) break;
  }
  return cues.length ? `Think about: ${cues.map((c) => `“${c}”`).join(", ")}.` : `Think about what your notes say about ${a} and ${b}.`;
}
