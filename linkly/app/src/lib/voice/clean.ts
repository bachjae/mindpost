// Tidying dictated text, all on this device: drop sound tags and filler words, fix repeats and capitals,
// and snap near-misses to the terms in the student's own notes ("chlorofil" -> "chlorophyll").

const FILLERS = /\b(?:u+m+|u+h+m*|e+r+m+|e+h+|h+m+|mm+)\b[,.]?\s*/gi;

/** Whisper writes sounds as "[BLANK_AUDIO]" or "(coughs)"; those aren't words the student said. */
export function stripSounds(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)|♪/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tidy(text: string): string {
  let t = stripSounds(text).replace(FILLERS, "");
  // "the the" -> "the" (stuttered repeats), case-insensitive, keeping the first.
  t = t.replace(/\b(\w+)(\s+\1\b)+/gi, "$1");
  t = t.replace(/\s+([,.!?;:])/g, "$1").replace(/([,.!?;:])(?=\w)/g, "$1 ").replace(/\s+/g, " ").trim();
  t = t.replace(/^[,.;:]\s*/, "");
  if (!t) return "";
  // Capitalise the start and each new sentence.
  t = t.replace(/(^|[.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
  return t;
}

function distance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let prev2: number[] = [];
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[n];
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export interface Vocab {
  /** squashed form -> term as written in the notes */
  terms: Map<string, string>;
  /** every word in the notes, squashed: a word the notes use is never "corrected" */
  known: Set<string>;
  maxWords: number;
}

/** Terms worth snapping to: idea names and longer words from the notes. */
export function buildVocab(terms: string[], notes = ""): Vocab {
  const map = new Map<string, string>();
  const known = new Set<string>();
  let maxWords = 1;
  for (const w of notes.split(/[^A-Za-z0-9'-]+/)) if (w) known.add(squash(w));
  const add = (t: string) => {
    // Keep capitals only where they mean something (ATP, NADH, mRNA); sentence case is fixed later.
    const raw = t.trim();
    const term = /[A-Z]/.test(raw.slice(1)) ? raw : raw.toLowerCase();
    const sq = squash(term);
    if (sq.length < 5 || map.has(sq)) return;
    map.set(sq, term);
    maxWords = Math.max(maxWords, Math.min(3, term.split(/\s+/).length));
  };
  terms.forEach(add);
  // Long, unusual words in the notes (likely subject terms).
  for (const w of notes.split(/[^A-Za-z0-9-]+/)) if (w.length >= 8) add(w);
  for (const t of terms) for (const w of t.split(/\s+/)) known.add(squash(w));
  return { terms: map, known, maxWords };
}

/** Spell words the way they sound, so "chlorofil" and "chlorophyll" meet. */
const sound = (s: string) =>
  s
    .replace(/ph/g, "f")
    .replace(/ck/g, "k")
    .replace(/qu/g, "kw")
    .replace(/y/g, "i")
    .replace(/(.)\1+/g, "$1");

function close(heard: string, term: string): boolean {
  if (heard === term || Math.abs(heard.length - term.length) > 3) return false;
  // Same first letter keeps "glucose" from turning into "close".
  if (heard[0] !== term[0]) return false;
  const a = sound(heard);
  const b = sound(term);
  const allowed = b.length >= 10 ? 3 : b.length >= 7 ? 2 : 1;
  return distance(a, b) <= allowed;
}

/** Replace words (or runs of up to three words) that sound like a notebook term but were heard wrong. */
export function applyVocab(text: string, vocab: Vocab | null): string {
  if (!vocab || !vocab.terms.size) return text;
  const tokens = text.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  const word = (t: string) => squash(t);
  for (let i = 0; i < tokens.length; i++) {
    let hit: { n: number; term: string } | null = null;
    // Shortest run first, so a match never swallows the next word.
    for (let n = 1; n <= Math.min(vocab.maxWords + 1, tokens.length - i) && !hit; n++) {
      const run = tokens.slice(i, i + n);
      const heard = word(run.join(""));
      if (heard.length < 5) continue;
      const exact = vocab.terms.get(heard);
      if (exact) {
        const same = run.map((t) => t.replace(/[^A-Za-z0-9-]/g, "")).join(" ").toLowerCase() === exact.toLowerCase();
        if (same) break; // already right
        hit = { n, term: exact };
        continue;
      }
      if (n === 1 && vocab.known.has(heard)) continue; // a real word from the notes: leave it alone
      for (const [sq, term] of vocab.terms) {
        if (!close(heard, sq)) continue;
        const termWords = term.split(/\s+/).length;
        // Several heard words may only become a one-word term if none of them is itself a known word.
        if (n > 1 && termWords === 1 && run.some((t) => vocab.known.has(word(t)))) continue;
        if (Math.abs(n - termWords) > 1) continue;
        hit = { n, term };
        break;
      }
    }
    if (!hit) {
      out.push(tokens[i]);
      continue;
    }
    const run = tokens.slice(i, i + hit.n);
    const lead = run[0].match(/^[^A-Za-z0-9]+/)?.[0] ?? "";
    const trail = run[run.length - 1].match(/[^A-Za-z0-9]+$/)?.[0] ?? "";
    const capital = /^[A-Z]/.test(run[0].replace(/^[^A-Za-z]+/, "")) && !/^[A-Z]/.test(hit.term);
    out.push(lead + (capital ? hit.term[0].toUpperCase() + hit.term.slice(1) : hit.term) + trail);
    i += hit.n - 1;
  }
  return out.join(" ");
}

/** Everything a dictated piece of text goes through before it reaches the page. */
export function polish(text: string, vocab: Vocab | null): string {
  return tidy(applyVocab(tidy(text), vocab));
}
