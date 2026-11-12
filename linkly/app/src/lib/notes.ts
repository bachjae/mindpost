// Pure text helpers for notes: tidy raw text from files and speech, split long notes into
// sections, tell real ideas from titles and admin lines, and find exact quotes.

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DAYS = "mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?";

/** Lines that are about the class, not the subject: homework, dates, page numbers, lecturer names. */
export function isAdminLine(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  const l = t.toLowerCase();
  if (/^(homework|hw|assignment|reading|readings|due|reminder|announcements?|office hours|quiz on|exam on|test on|next (class|week|lecture)|see you)\b/.test(l)) return true;
  if (/^(prof(essor)?\.?|dr\.?|instructor|teacher|lecturer|ta|author|by)\s*:?\s+[a-z]/i.test(t) && t.split(/\s+/).length <= 8) return true;
  if (/^(page|p\.|slide)\s*\d+(\s*(of|\/)\s*\d+)?\s*:?$/i.test(t)) return true;
  if (/^\d+\s*(\/|of)\s*\d+$/.test(t) || /^\d{1,3}$/.test(t)) return true;
  if (/^(©|copyright\b|all rights reserved)/i.test(t)) return true;
  // A line that is only a date.
  if (new RegExp(`^(?:(?:${DAYS})[,.]?\\s+)?(?:${MONTHS})[.]?\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?$`, "i").test(t)) return true;
  if (/^\d{1,2}[/.-]\d{1,2}([/.-]\d{2,4})?$/.test(t)) return true;
  return false;
}

/** A heading that names the class rather than an idea: "BIO 101 - Lecture 7", "Chapter 4", "Unit 2 notes". */
export function isCourseHeading(line: string): boolean {
  const t = line.trim().replace(/[:\-–—]+$/, "");
  if (!t || t.split(/\s+/).length > 9 || /[.!?]$/.test(t)) return false;
  return /^[A-Z]{2,5}[\s-]?\d{2,4}[A-Z]?\b/.test(t) || /^(lecture|chapter|unit|week|module|lesson|section|part|class|topic)\s+\d+\b/i.test(t) || /\b(lecture|class|study|revision|review)\s+notes\b/i.test(t);
}

/**
 * Clean text that came from a PDF, slides, a transcript or a paste: normalise spaces, rejoin words
 * split across lines, and drop page numbers and repeated running headers. The wording is untouched.
 */
export function cleanNotes(raw: string): string {
  let text = raw.replace(/\r\n?/g, "\n").replace(/[  -​ 　]/g, " ").replace(/­/g, "");
  text = text.replace(/([A-Za-z])-\n([a-z])/g, "$1$2"); // "photo-\nsynthesis"
  const lines = text.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim());
  // A short line repeated on many pages is a running header or footer.
  const counts = new Map<string, number>();
  for (const l of lines) if (l && l.length <= 60) counts.set(l.toLowerCase(), (counts.get(l.toLowerCase()) ?? 0) + 1);
  const out: string[] = [];
  const seenRepeated = new Set<string>();
  for (const l of lines) {
    const key = l.toLowerCase();
    if (/^(page\s*)?\d{1,3}(\s*(\/|of)\s*\d{1,3})?$/i.test(l)) continue;
    if (l && (counts.get(key) ?? 0) >= 4 && l.length <= 60) {
      if (seenRepeated.has(key)) continue;
      seenRepeated.add(key);
    }
    out.push(l);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** The notes without class admin (title lines, homework, dates). Used to find ideas, not for display. */
export function studyText(notes: string): string {
  const lines = notes.split("\n");
  const kept = lines.filter((l) => !isAdminLine(l) && !isCourseHeading(l) && !/^slide \d+:?$/i.test(l.trim()));
  return kept.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function looksLikeHeading(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 70) return false;
  if (/^#{1,6}\s/.test(t) || /^slide \d+:?$/i.test(t)) return true;
  if (/^(\d+(\.\d+)*[.)]?|[IVX]+\.)\s+[A-Z]/.test(t) && !/[.!?]$/.test(t)) return true;
  return /:$/.test(t) && t.split(/\s+/).length <= 8;
}

/**
 * Split notes into sections of roughly `target` characters, breaking at headings and blank lines
 * (never mid-paragraph unless one paragraph is enormous). Each section becomes one concept map.
 */
export function splitSections(notes: string, target = 3500, max = 5000): string[] {
  const text = notes.trim();
  if (text.length <= max) return text ? [text] : [];
  // Paragraph blocks; a heading starts a new block.
  const blocks: string[] = [];
  let cur: string[] = [];
  const flush = () => {
    if (cur.length) blocks.push(cur.join("\n"));
    cur = [];
  };
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      flush();
      continue;
    }
    if (looksLikeHeading(line)) flush();
    cur.push(line);
  }
  flush();
  // Break up any single block that is far too long (e.g. an unpunctuated transcript).
  const pieces: { text: string; heading: boolean }[] = [];
  for (const b of blocks) {
    const heading = looksLikeHeading(b.split("\n")[0]);
    if (b.length <= max) {
      pieces.push({ text: b, heading });
      continue;
    }
    const sents = b.split(/(?<=[.!?])\s+/);
    let part = "";
    for (const s of sents) {
      if (part && part.length + s.length + 1 > target) {
        pieces.push({ text: part, heading: false });
        part = "";
      }
      if (s.length > max) {
        for (let i = 0; i < s.length; i += target) pieces.push({ text: s.slice(i, i + target), heading: false });
      } else part += (part ? " " : "") + s;
    }
    if (part) pieces.push({ text: part, heading: false });
  }
  const sections: string[] = [];
  let acc = "";
  for (const p of pieces) {
    const wouldBe = acc.length + p.text.length + 2;
    // Start a new section when full, or at a heading once the section is reasonably sized.
    if (acc && (wouldBe > max || (p.heading && acc.length >= target * 0.5) || acc.length >= target)) {
      sections.push(acc);
      acc = "";
    }
    acc += (acc ? "\n\n" : "") + p.text;
  }
  if (acc) {
    // A tiny tail joins the previous section instead of becoming a 1-idea map.
    if (sections.length && acc.length < 500 && sections[sections.length - 1].length + acc.length <= max + 600) sections[sections.length - 1] += "\n\n" + acc;
    else sections.push(acc);
  }
  return sections;
}

const GENERIC_LABELS = new Set(
  "overview summary introduction intro conclusion conclusions notes note example examples definition definitions key terms key ideas key points main idea main ideas details topic topics lecture chapter unit section slide slides page homework assignment reading review recap objectives learning objectives agenda outline questions practice vocabulary terms background misc other stages steps step process things stuff part parts types kinds"
    .split(" ")
    .concat(["key terms", "key ideas", "key points", "main idea", "main ideas", "learning objectives"]),
);

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function stemWord(w: string): string {
  return w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(es|s)$/, "") : w;
}

/** Same idea, allowing for case, punctuation and plural: "Proton Gradients" ~ "proton gradient". */
export function sameLabel(a: string, b: string): boolean {
  const A = norm(a).split(" ").map(stemWord).join(" ");
  const B = norm(b).split(" ").map(stemWord).join(" ");
  return !!A && A === B;
}

/** Labels that are never real ideas: course codes, "Lecture 7", teachers, dates, bare headings, filler. */
export function isJunkLabel(label: string): boolean {
  const t = label.trim();
  const n = norm(t);
  if (n.length < 2) return true;
  if (GENERIC_LABELS.has(n)) return true;
  if (/^[A-Z]{2,5}[\s-]?\d{2,4}[A-Z]?$/.test(t)) return true; // BIO 101
  if (/^(lecture|chapter|unit|week|module|lesson|section|part|slide|page|step|stage|class|problem|question|figure|table)\s*\d+[a-z]?$/i.test(t)) return true;
  if (/^(prof(essor)?|dr|mr|mrs|ms|instructor|teacher)\b\.?/i.test(t)) return true;
  // "Oct 12", "Friday", "November" (but "Sun", "May" and "March" alone are real words).
  if (new RegExp(`^(?:${MONTHS}|${DAYS})\\.?\\s+\\d{1,2}(st|nd|rd|th)?$`, "i").test(t)) return true;
  if (/^(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|september|october|november|december)$/i.test(t)) return true;
  if (/^\d+([./-]\d+)*$/.test(t)) return true;
  return false;
}

/** Split into sentences / lines, without bullet markers. */
export function noteSentences(notes: string): string[] {
  return notes
    .replace(/\r/g, "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim().replace(/^[-*•–]\s+|^\d+[.)]\s+/, ""))
    .filter((s) => s.length > 3);
}

/** A short exact quote (≤ 20 words) from the notes that mentions the label, or "" if none does. */
export function findQuote(notes: string, label: string, sentences = noteSentences(notes)): string {
  const words = norm(label).split(" ").filter((w) => w.length > 2).map(stemWord);
  if (!words.length) return "";
  let best = "";
  let bestScore = 0;
  for (const s of sentences) {
    if (isAdminLine(s) || isCourseHeading(s)) continue;
    const ns = " " + norm(s).split(" ").map(stemWord).join(" ") + " ";
    const hit = words.filter((w) => ns.includes(" " + w + " ")).length / words.length;
    // Prefer sentences that define the idea (it comes first) and are a sensible length.
    const starts = ns.trimStart().startsWith(words[0]) ? 0.25 : 0;
    const score = hit + starts + (s.split(/\s+/).length >= 5 ? 0.1 : 0);
    if (hit >= 0.6 && score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best.split(/\s+/).slice(0, 20).join(" ");
}

/** True when `quote` really appears in the notes (ignoring case, spacing and punctuation). */
export function quoteInNotes(notes: string, quote: string): boolean {
  const q = norm(quote);
  return q.length >= 8 && norm(notes).includes(q);
}

/** The first line that reads like a topic title, with any course code and lecture number removed. */
export function guessTitle(notes: string): string {
  for (const raw of notes.split("\n").slice(0, 8)) {
    let t = raw.trim().replace(/^#+\s*/, "");
    if (!t || isAdminLine(t)) continue;
    if (t.length > 70 || /[.!?]$/.test(t)) break;
    // "BIO 101 - Lecture 7: Cell Respiration" -> "Cell Respiration"
    t = t
      .replace(/^[A-Z]{2,5}[\s-]?\d{2,4}[A-Z]?\s*[-–—:|,]?\s*/, "")
      .replace(/^(lecture|chapter|unit|week|module|lesson|section|part|class|topic)\s+\d+[a-z]?\s*[-–—:|,.]?\s*/i, "")
      .replace(/\s*[-–—:|]\s*$/, "")
      .trim();
    if (t.length >= 3 && !isJunkLabel(t)) return t.slice(0, 60);
  }
  return "";
}
