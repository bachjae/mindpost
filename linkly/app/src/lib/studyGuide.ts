// The study guide: the notes Stickwell writes from whatever the student brought in (a lecture recording,
// rough notes, slides). It is plain Markdown with a fixed shape, so the app can read it back:
//
//   > **In short:** the main point in 2-3 sentences
//   ## Section heading
//   - a bullet with a **key term**
//   ## Key terms
//   - **Term**: definition
//   ## Check yourself
//   Q: a question
//   A: its answer
//
// Models write it as plain text (long text inside JSON makes small models stop early or break the JSON).

export interface GuideSection {
  heading: string;
  body: string;
}
export interface Guide {
  /** The main point, 2-3 sentences ("" when the model left it out). */
  short: string;
  sections: GuideSection[];
  terms: { term: string; def: string }[];
  checks: { q: string; a: string }[];
}

const TERMS_H = /^(key\s+terms?|glossary|vocabulary|terms?(\s+to\s+know)?|definitions?)$/i;
const CHECKS_H = /^(check\s+yourself|self[- ]?check|practice(\s+questions?)?|review\s+questions?|questions?\s+(for|to)\s+review|test\s+yourself|questions?)$/i;
const SHORT_RE = /^>?\s*\**\s*(in short|tl;?dr|summary|big idea|overview)\s*:?\s*\**\s*:?\s*/i;

// Marks come off; a stray "**" a model left unclosed goes too.
const stripMd = (s: string) => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*\*/g, "").replace(/(^|[^*])\*([^*\n]+)\*/g, "$1$2").replace(/`([^`]+)`/g, "$1").trim();

/** A definition in pieces, where each first mention of another key term points at that term. */
export function linkTerms(text: string, self: number, terms: { term: string }[]): { text: string; to?: number }[] {
  const names = terms
    .map((t, to) => ({ to, name: t.term.replace(/\s*\([^)]*\)/g, "").trim() }))
    .filter((t) => t.to !== self && t.name.length >= 3)
    .sort((a, b) => b.name.length - a.name.length);
  if (!names.length) return [{ text }];
  const re = new RegExp(`(?<![\\p{L}\\d])(${names.map((n) => n.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})((?:e?s)?)(?![\\p{L}\\d])`, "giu");
  const out: { text: string; to?: number }[] = [];
  const used = new Set<number>();
  let at = 0;
  for (const m of text.matchAll(re)) {
    const to = names.find((n) => n.name.toLowerCase() === m[1].toLowerCase())!.to;
    if (used.has(to)) continue;
    used.add(to);
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], to });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** Tidy raw model text into the guide's shape and pull out the "Title:" / "Subject:" lines. */
export function readGuideText(raw: string): { title: string; subject: string; guide: string } {
  let text = raw.replace(/<think>[\s\S]*?<\/think>/g, "").replace(/<think>[\s\S]*$/, "").replace(/\r/g, "");
  // A reply wrapped whole in a code fence.
  text = text.replace(/^\s*```(?:markdown|md|text)?\s*\n/i, "").replace(/\n```\s*$/, "");
  const meta = (name: string) => {
    const m = text.match(new RegExp(`^[\\s#>*]*${name}\\**\\s*:\\s*\\**\\s*(.+)$`, "im"));
    const v = m?.[1]?.replace(/\*+/g, "").trim() ?? "";
    // A copied placeholder ("<a short title>") is no title at all.
    return /^<.*>$|^\[.*\]$/.test(v) ? "" : v;
  };
  let title = meta("title");
  const subject = meta("subject");
  const lines: string[] = [];
  for (const line of text.split("\n")) {
    if (/^[\s#>*]*(title|subject)\**\s*:/i.test(line)) continue;
    let l = line.replace(/\s+$/, "");
    // "# Heading" is the document title when none was given; otherwise every heading is a section.
    const h = l.match(/^\s*(#{1,6})\s*(.+?)\s*#*$/);
    if (h) {
      // Small models stutter the marks ("## ## Antigens").
      const words = stripMd(h[2].replace(/^(#+\s*)+/, "")).replace(/:$/, "");
      if (h[1].length === 1 && !title && !lines.some((x) => x.trim())) {
        title = words;
        continue;
      }
      // The key terms and the questions are always sections of their own, however deep the model nested them.
      l = `${h[1].length >= 3 && !TERMS_H.test(words) && !CHECKS_H.test(words) ? "###" : "##"} ${words}`;
    } else if (/^\s*\*\*[^*]{2,60}\*\*:?\s*$/.test(l) && !/^\s*[-*]\s/.test(l)) {
      // A line that is only bold text is a heading written the lazy way.
      l = `## ${stripMd(l).replace(/:$/, "")}`;
    }
    l = l.replace(/^(\s*)[•●▪◦]\s*/, "$1- ").replace(/^(\s*)\*\s+(?!\*)/, "$1- ");
    lines.push(l);
  }
  // A model that only used "###" meant them as its sections.
  if (!lines.some((l) => /^## (?!Key terms$|Check yourself$)/i.test(l) && !TERMS_H.test(l.slice(3)) && !CHECKS_H.test(l.slice(3))) && lines.some((l) => l.startsWith("### "))) {
    for (let i = 0; i < lines.length; i++) if (lines[i].startsWith("### ")) lines[i] = lines[i].slice(1);
  }
  // A reply that wrote the notes twice (a draft, a rule, then a fuller go) keeps the fuller one. Rules go either way.
  const blocks = lines.join("\n").split(/\n\s*(?:-{3,}|\*{3,}|_{3,})\s*(?=\n|$)/);
  const heads = blocks.map((b) => new Set([...b.matchAll(/^## (.+)$/gm)].map((m) => m[1].toLowerCase()).filter((h) => !TERMS_H.test(h) && !CHECKS_H.test(h))));
  const size = (b: string) => b.split(/\s+/).length;
  const kept = blocks.filter((b, i) => !heads.some((o, j) => j !== i && heads[i].size >= 2 && o.size >= 2 && [...heads[i]].filter((h) => o.has(h)).length * 2 >= Math.min(o.size, heads[i].size) && (size(blocks[j]) > size(b) || (size(blocks[j]) === size(b) && j > i))));
  let guide = kept.join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
  // "In short: ..." written as a plain paragraph becomes the callout.
  guide = guide.replace(/^(?!>)\**(in short|tl;?dr|big idea)\**\s*:\s*\**\s*(.+)$/im, (_m, _k, rest: string) => `> **In short:** ${rest.trim()}`);
  return { title: title.slice(0, 80), subject: subject.slice(0, 60), guide };
}

/**
 * A heading copied from the instructions instead of written for the notes: a described placeholder
 * ("A heading for the first topic", "Topic 1"), or a heading of the example the instructions show
 * (EXAMPLE_HEADINGS, kept in step with the prompt by a test). Small models do both now and then.
 */
export const EXAMPLE_HEADINGS = ["Setting up the board", "Taking a turn"];
const PLACEHOLDER_H = new RegExp(
  `^(a |the )?(section |topic )?heading\\b|^(section|topic|part|heading)\\s*\\d*$|^name of |^your (heading|topic)|^(first|second|third|next) topic$|^examples?$|^(${EXAMPLE_HEADINGS.join("|")})$`,
  "i",
);

/** The words of the example in the instructions (a made-up game), which must never turn up in real notes. */
const EXAMPLE_LEAK = /\bzentro\b|centre square stays empty|linking three towers/i;

/** Give a section with a copied placeholder heading a real one: the first key term it explains. */
function nameSection(s: GuideSection): GuideSection {
  if (!PLACEHOLDER_H.test(s.heading)) return s;
  // Its first key term names it; failing that, its opening words.
  const term = s.body.match(/\*\*([^*]{2,50})\*\*/)?.[1] ?? s.body.replace(/^[\s\-*\d.)]+/, "").split(/\s+/).slice(0, 4).join(" ");
  return { ...s, heading: term.replace(/[:.,;]+$/, "").replace(/\s*\([^)]*\)\s*$/, "") };
}

/** Read a guide back into its parts. Never throws: text with no headings is one untitled section. */
export function parseGuide(md: string): Guide {
  const out: Guide = { short: "", sections: [], terms: [], checks: [] };
  let heading = "";
  let buf: string[] = [];
  const flush = () => {
    const body = buf.join("\n").trim();
    buf = [];
    if (!body && !heading) return;
    if (TERMS_H.test(heading)) {
      for (const line of body.split("\n")) {
        const m = line.match(/^\s*(?:[-*]|\d+[.)])?\s*\**([^*:\n]{2,60}?)\**\s*(?::|\s[–—-]\s)\s*\**\s*(.{3,})$/);
        if (m) out.terms.push({ term: stripMd(m[1]), def: stripMd(m[2]) });
      }
      return;
    }
    if (CHECKS_H.test(heading)) {
      out.checks.push(...readChecks(body));
      return;
    }
    // A model that wrote an "Overview" section instead of the "In short" line meant the same thing.
    if (!out.short && !out.sections.length && /^(overview|summary|in short|introduction|big picture|main idea)$/i.test(heading) && body.split(/\s+/).length <= 90) {
      out.short = body
        .split("\n")
        .map((l) => stripMd(l.replace(/^\s*(?:[-*]|\d+[.)])\s+/, "")))
        .filter(Boolean)
        .map((l) => (/[.!?]$/.test(l) ? l : `${l}.`))
        .join(" ");
      return;
    }
    // "Key terms: a, b, c" as a bullet inside a section lists names with no meanings: it only repeats the bold words.
    const kept = body
      .split("\n")
      .filter((l) => !/^\s*(?:[-*]\s+)?\**key terms?\**\s*:/i.test(l))
      .join("\n")
      .trim();
    if (kept) out.sections.push(nameSection({ heading, body: kept }));
  };
  for (const line of md.replace(/\r/g, "").split("\n")) {
    const h = line.match(/^##\s+(.+)$/);
    if (h) {
      flush();
      heading = stripMd(h[1]);
      continue;
    }
    if (!out.short && !heading && SHORT_RE.test(line) && /^>|in short|tl;?dr/i.test(line)) {
      out.short = stripMd(line.replace(SHORT_RE, "")).replace(/^(main (point|idea)|summary|overview|big idea)\s*:\s*/i, "");
      continue;
    }
    // The callout may run over several quoted lines.
    if (out.short && !heading && !buf.some((b) => b.trim()) && /^>\s*\S/.test(line)) {
      out.short += ` ${stripMd(line.replace(/^>\s*/, ""))}`;
      continue;
    }
    buf.push(line);
  }
  flush();
  return out;
}

/** "Q: … / A: …" pairs (also "1. question" followed by "Answer: …"). */
export function readChecks(body: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  let q = "";
  let a = "";
  let on: "q" | "a" | null = null;
  const push = () => {
    if (q.trim() && a.trim()) out.push({ q: stripMd(q), a: stripMd(a) });
    q = "";
    a = "";
  };
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const qm = line.match(/^(?:[-*]\s*)?(?:\d+[.)]\s*)?\**(?:q(?:uestion)?\s*\d*)\**\s*[:.)]\s*\**\s*(.+)$/i);
    const am = line.match(/^(?:[-*]\s*)?\**(?:a(?:nswer)?)\**\s*[:.)]\s*\**\s*(.+)$/i);
    const numbered = line.match(/^\d+[.)]\s+(.+\?)\s*$/);
    if (qm) {
      push();
      q = qm[1];
      on = "q";
      // "Q: …? A: …" on one line.
      const both = q.match(/^(.+?\?)\s*\**a(?:nswer)?\**\s*:\s*\**\s*(.+)$/i);
      if (both) {
        q = both[1];
        a = both[2];
        on = "a";
      }
    } else if (am) {
      a = am[1];
      on = "a";
    } else if (numbered) {
      push();
      q = numbered[1];
      on = "q";
    } else if (on === "a") a += ` ${line}`;
    else if (on === "q") q += ` ${line}`;
  }
  push();
  return out;
}

/** Put a guide's parts back together as Markdown. */
export function writeGuide(g: Guide): string {
  const parts: string[] = [];
  if (g.short.trim()) parts.push(`> **In short:** ${g.short.trim()}`);
  for (const s of g.sections) parts.push(`${s.heading ? `## ${s.heading}\n` : ""}${s.body.trim()}`);
  if (g.terms.length) parts.push(`## Key terms\n${g.terms.map((t) => `- **${t.term}**: ${t.def}`).join("\n")}`);
  if (g.checks.length) parts.push(`## Check yourself\n${g.checks.map((c) => `Q: ${c.q}\nA: ${c.a}`).join("\n\n")}`);
  return parts.join("\n\n");
}

/** A question boiled down to its content words in order-free form, so rewordings of one question match. */
export function questionKey(q: string): string {
  const glue = new Set("a an the is are was were do does did of in on at to for from by with during into and or that this it its what which how why when where who many much happens happen".split(" "));
  return [...new Set((q.toLowerCase().match(/[a-z0-9+]+/g) ?? []).filter((w) => !glue.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, "")))].sort().join(" ");
}

/** Long sources are written up a part at a time: one guide from the parts, in order, with terms and questions pooled. */
export function mergeGuides(parts: string[], short = ""): string {
  const all = parts.map(parseGuide);
  const seenT = new Set<string>();
  const seenQ = new Set<string>();
  const seenH = new Map<string, GuideSection>();
  const sections: GuideSection[] = [];
  for (const g of all) {
    for (const s of g.sections) {
      // A topic that carries over into the next part continues under the same heading.
      const key = s.heading.toLowerCase();
      const prev = key ? seenH.get(key) : undefined;
      if (prev) prev.body = `${prev.body}\n${s.body}`;
      else {
        const copy = { ...s };
        sections.push(copy);
        if (key) seenH.set(key, copy);
      }
    }
  }
  return writeGuide({
    short: short || all.find((g) => g.short)?.short || "",
    sections,
    terms: all.flatMap((g) => g.terms).filter((t) => {
      const k = t.term.toLowerCase();
      return seenT.has(k) ? false : (seenT.add(k), true);
    }),
    checks: all.flatMap((g) => g.checks).filter((c) => {
      // The same question in other words ("How many ATP are produced in / during glycolysis?") is asked once.
      const k = questionKey(c.q);
      return seenQ.has(k) ? false : (seenQ.add(k), true);
    }),
  });
}

/**
 * Flashcards that need no further AI call: one per check question, then one per key term (term on the front).
 * Definitions that just repeat the term are left out.
 */
export function cardsFromGuide(md: string): { front: string; back: string }[] {
  const g = parseGuide(md);
  const cards: { front: string; back: string }[] = [];
  for (const c of g.checks) cards.push({ front: c.q, back: c.a });
  for (const t of g.terms) {
    if (t.def.length < 8 || t.def.toLowerCase() === t.term.toLowerCase()) continue;
    // The bare term is always good grammar ("What is Calvin cycle?" is not).
    cards.push({ front: t.term, back: t.def });
  }
  return cards;
}

/** Does this text do the job of a guide? (Used to ask a model again, and by tests.) */
export function guideProblems(md: string, sourceWords: number): string[] {
  const g = parseGuide(md);
  const words = md.split(/\s+/).filter(Boolean).length;
  const problems: string[] = [];
  if (!g.sections.some((s) => s.heading)) problems.push('use "## " headings to split the notes into sections');
  // Notes far shorter than the source have dropped what the student needs (a long transcript shrinks more).
  const floor = Math.min(220, Math.round(sourceWords * 0.3));
  if (words < floor) problems.push(`the notes are too short (${words} words): keep every fact, number, example and step from the source`);
  if (!/^\s*(?:[-*]|\d+[.)])\s/m.test(md)) problems.push('use "- " bullet points');
  if (EXAMPLE_LEAK.test(md)) problems.push("the notes copy the example about the made-up game: write about the SOURCE only");
  return problems;
}

// Everyday words and the talk around a lesson: none of them is something the notes "left out".
const COMMON = new Set(
  `about above across actually after again against almost already alright always another answer anybody anyone anything around basically because before behind being believe below better between called cannot chapter class classes common course different during easily either enough everybody everyone everything exactly example examples finally finish finished follow following forget forgot friday getting giving going happen happens having homework however important instead itself lecture little looking making maybe midterm minute minutes monday moment morning myself nothing number numbers okay other others people person please pretty probably question questions quickly rather really reason remember review right saturday second should simple simply slides something sometimes started starting still sunday taking talking textbook textbooks thanks their themselves there therefore these thing things think thinking those though through thursday today together tomorrow toward towards tuesday turned under understand until using usually wanted wednesday week weeks whether which while whole without would yesterday yourself`.split(/\s+/),
);

/** The words that carry a passage's subject: longer words that aren't everyday speech, cut to their stem. */
export function topicWords(text: string): string[] {
  return [...new Set((text.toLowerCase().match(/[a-z][a-z0-9+-]{5,}/g) ?? []).filter((w) => !COMMON.has(w) && !COMMON.has(w.replace(/s$/, ""))).map((w) => w.replace(/(ations?|ing|ed|es|s)$/, "")))];
}

/** Is this an everyday word, or talk around a lesson ("homework", "everyone"), rather than a subject word? */
export function everyday(word: string): boolean {
  const w = word.toLowerCase();
  return w.length < 6 || COMMON.has(w) || COMMON.has(w.replace(/s$/, ""));
}

/**
 * The stretches of the source the notes left out (small models often drop the end of a long source).
 * The source is looked at about 60 words at a time. A stretch was left out when several of its subject
 * words appear nowhere in the notes ("lactic", "ethanol", "regenerate" when fermentation was skipped).
 * Returns the missed stretches, in order, joined where they touch.
 */
export function missedParts(source: string, guide: string, size = 60): string[] {
  const notes = topicWords(guide);
  // "lactate" covers "lactic", "ferment" covers "fermentation": the first letters are enough.
  const inNotes = (w: string) => notes.some((n) => n === w || (w.length >= 5 && n.length >= 5 && n.slice(0, 5) === w.slice(0, 5)));
  const tokens = source.split(/\s+/).filter(Boolean);
  const missed: string[] = [];
  let run: string[] = [];
  const close = () => {
    if (run.length) missed.push(run.join(" "));
    run = [];
  };
  for (let i = 0; i < tokens.length; i += size) {
    const chunk = tokens.slice(i, i + size);
    const topical = topicWords(chunk.join(" "));
    const absent = topical.filter((w) => !inNotes(w));
    if (absent.length >= 4 && absent.length / topical.length >= 0.35) run.push(...chunk);
    else close();
  }
  close();
  return missed.filter((m) => m.split(/\s+/).length >= 25);
}

/** A piece of the guide as plain text, for reading aloud (no Markdown marks). */
export function guideText(md: string): string {
  return md
    .split("\n")
    .map((l) => stripMd(l.replace(/^#+\s*/, "").replace(/^>\s*/, "").replace(/^\|?\s*:?-{2,}[-|:\s]*$/, "")))
    .join("\n");
}

/**
 * The guide as the text other AI steps work from (cards, quiz, diagrams, the tutor): the overview, the sections
 * under plain headings, and the key terms as "Term: meaning". The check questions are left out, so new
 * questions are written from the material rather than copied from the ones already there.
 */
export function guideSource(md: string): string {
  const g = parseGuide(md);
  const parts: string[] = [];
  if (g.short) parts.push(g.short);
  for (const s of g.sections) parts.push(`${s.heading ? `${s.heading}\n` : ""}${guideText(s.body)}`.trim());
  if (g.terms.length) parts.push(g.terms.map((t) => `${t.term}: ${t.def}`).join("\n"));
  return parts.join("\n\n");
}

/** Class chatter that is not study material: greetings, homework, what is on next week. */
const CHATTER = /\b(good (morning|afternoon|evening)|homework|midterm review|next (week|class|lecture)|office hours|attendance|let'?s get started|see you (next|on)|any questions|today,? (we|i)('ll| will| are going to| am going to|'re going to|'m going to) (discuss|talk about|cover|look at|learn about|be discussing))\b/i;
const LOGISTICS_H = /^(homework|assignments?|announcements?|reminders?|logistics|housekeeping|admin(istrative)?( notes?)?|class (notes|business)|next (class|week|lecture|time)|upcoming|closing( remarks)?)$/i;

/**
 * Take out what a model let through from a lecture that is not study material: a section about homework
 * or announcements, bullets that are only chatter, and an overview that greets the class instead of
 * stating the point (it is then asked for again, see guideWith).
 */
export function dropChatter(md: string): string {
  const g = parseGuide(md);
  const sections = g.sections
    .filter((s) => !LOGISTICS_H.test(s.heading))
    .map((s) => ({ ...s, body: s.body.split("\n").map(quiet).filter((l) => /[a-z]/i.test(l.replace(/^\s*(?:[-*]|\d+[.)])\s*/, ""))).join("\n").trim() }))
    .filter((s) => s.body);
  const short = quiet(g.short);
  return writeGuide({ ...g, short: short.split(/\s+/).length >= 6 ? short : "", sections });
}

/** A line with its chatter sentences ("Good morning, everyone.", "Homework is due Friday.") taken out. */
function quiet(line: string): string {
  const chat = (s: string) => CHATTER.test(s.replace(/\*\*/g, ""));
  if (!chat(line)) return line;
  const lead = line.match(/^\s*(?:[-*]|\d+[.)])\s+/)?.[0] ?? "";
  return (lead + line.slice(lead.length).split(/(?<=[.!?])\s+/).filter((x) => !chat(x)).join(" ")).trimEnd();
}

/**
 * Mark each key term where the notes first use it. Models are asked to bold terms as they explain them and
 * the bigger ones often don't; the key-terms list says which words they are, so the marking can be done here.
 */
export function markTerms(md: string): string {
  const g = parseGuide(md);
  if (!g.terms.length) return md;
  const sections = g.sections.map((s) => ({ ...s }));
  // Longest first, so "Krebs cycle" is marked before "cycle" could be.
  for (const t of [...g.terms].sort((a, b) => b.term.length - a.term.length)) {
    const name = t.term.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (name.length < 2) continue;
    const esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    // Already marked somewhere (on its own or inside a longer marked phrase): leave the model's choice alone.
    if (sections.some((s) => new RegExp(`\\*\\*[^*]*${esc}[^*]*\\*\\*`, "i").test(s.body))) continue;
    const find = new RegExp(`(^|[^\\w*])(${esc}(?:e?s)?)(?![\\w*])`, "i");
    for (const s of sections) {
      // Not inside something already bold: only the text outside "**...**" is searched.
      const parts = s.body.split(/(\*\*[^*]+\*\*)/);
      const at = parts.findIndex((p) => !p.startsWith("**") && find.test(p));
      if (at < 0) continue;
      parts[at] = parts[at].replace(find, (_m, pre: string, word: string) => `${pre}**${word}**`);
      s.body = parts.join("");
      break;
    }
  }
  return writeGuide({ ...g, sections });
}

/** Add check questions to a guide that came back without any (the flashcards written from it serve as them). */
export function withChecks(md: string, cards: { front: string; back: string }[], max = 6): string {
  const g = parseGuide(md);
  if (g.checks.length >= 2) return md;
  const have = new Set(g.checks.map((c) => questionKey(c.q)));
  const more = cards.filter((c) => /\?\s*$/.test(c.front) && c.back.trim() && !have.has(questionKey(c.front))).slice(0, max - g.checks.length);
  return more.length ? writeGuide({ ...g, checks: [...g.checks, ...more.map((c) => ({ q: c.front.trim(), a: c.back.trim() }))] }) : md;
}
