// Reading notes without a model: headings, "Term: meaning" lines, and simple subject-verb-object sentences.
// Used by the offline demo AI, so a student with no AI connected still gets ideas and connections that
// make sense ("Evaporation leads to Condensation", not "Evaporation causes Water").
import type { LinkType } from "../types";

export interface HConcept {
  label: string;
  description: string;
  sourceQuote: string;
  /** The notes define it ("Term: meaning", "X is a…"). */
  defined?: boolean;
}
export interface HLink {
  from: string;
  to: string;
  type: LinkType;
  /** The sentence that says so (or the heading). */
  evidence?: string;
}
export interface HMap {
  title: string;
  concepts: HConcept[];
  links: HLink[];
}

// ---------- words ----------

const STOP = new Set(
  (
    "a an the and or but if then than so of to in on at by for with from into onto about as is are was were be been being it its this that these those there their they them we you your our i he she his her him not no yes do does did done can could would should may might will shall must just also very more most less much many some any each every other such own same both all only over under between through during before after above below up down out off again further once here when where why how what which who whom whose because while until nor too now still often usually always never sometimes one two three first second new like well even however therefore thus whereas although though since unless upon within without across along around among toward towards per via etc called known"
  ).split(" "),
);
const DETERMINERS = new Set("a an the this that these those its their his her our your some any each every another such".split(" "));
// Words that look like ideas but never are one on their own.
const VAGUE = new Set(
  "thing things way ways part parts kind kinds type types lot lots amount example examples factor factors another other others something someone people person time times place places result results case cases fact facts number numbers idea ideas form forms point points side sides end ends use uses level levels area areas group groups set sets order role roles process stage stages step steps rest top bottom".split(
    " ",
  ),
);

/** Verb -> the connection it states. Base forms; -s/-es/-ed/-ing forms are found from these. */
const VERB_TYPE: Record<string, LinkType> = {
  cause: "causes", trigger: "causes", drive: "causes", start: "causes", spark: "causes", provoke: "causes",
  lead: "leads_to", bring: "leads_to", result: "leads_to", become: "leads_to", turn: "leads_to", change: "leads_to", convert: "leads_to", feed: "leads_to", return: "leads_to", flow: "leads_to", pass: "leads_to", move: "leads_to", go: "leads_to",
  produce: "produces", make: "produces", release: "produces", form: "produces", create: "produces", build: "produces", generate: "produces", give: "produces", yield: "produces", synthesize: "produces", synthesise: "produces", secrete: "produces", emit: "produces",
  need: "requires", require: "requires", use: "requires", depend: "requires", rely: "requires", absorb: "requires", consume: "requires",
  increase: "increases", raise: "increases", boost: "increases", speed: "increases",  strengthen: "increases",
  decrease: "decreases", reduce: "decreases", lower: "decreases", limit: "decreases", slow: "decreases", weaken: "decreases", inhibit: "decreases", prevent: "decreases",
  contain: "is_part_of", include: "is_part_of", have: "is_part_of", hold: "is_part_of", store: "is_part_of",
  read: "requires",
};
/** Verbs that only join a subject to its object when nothing better is known (still mark a clause's verb). */
const OTHER_VERBS = new Set(
  "is are was were be been being am has had do does did happen occur grow drop shrink heat threaten declare control regulate modify package transport carry help support allow enable protect divide sit stand stay remain keep seem appear meet cool cools fall rise soak enter leave join split sort look earn race fight kill win lose say show see find know think mean means seem take put set get let run send receive respond pump digest break spread reach cross cover live die eat breathe block oppose equal reform condense line pull divide separate attach align replicate copy duplicate migrate expand dissolve bind fuse open close travel vibrate rotate orbit attract repel resist bond react mix melt freeze boil evaporate sink float compete invade conquer rule vote elect sign trade export import pay borrow lend save spend invest buy sell own work hire storm abolish execute support begin end train expose kill destroy attack defend fight cool warm absorb reflect refract bend measure act apply push lift drop catch throw hit collide accelerate decelerate charge discharge flow conduct insulate dilute diffuse filter excrete digest inhale exhale pump circulate transmit signal communicate learn teach remember forget explain describe compare contrast define list show prove calculate estimate predict test observe record collect form reach mean".split(
    " ",
  ),
);
/** Words that are a noun after "the"/"a" but a verb after a noun ("the supply" / "price supply"). */
const NOUN_OR_VERB = new Set(
  "supply demand cause change control form use store limit light cycle transport release package process need increase decrease rise fall flow return heat result drop feed charge signal measure work act trade rule test record list mix bond end support attack pump filter line copy sign vote display fight lift catch hit reach spread train storm cross cover set run break play pull push show cool freeze bend sink float save pay buy sell own open close travel help mean trigger start yield boost block lead drive power report balance count rate value cost price bank face hand head step stage point plan design pattern order effect impact matter"
    .split(" ")
    .flatMap((w) => [w, w.endsWith("s") || w.endsWith("sh") || w.endsWith("ch") || w.endsWith("x") ? `${w}es` : `${w}s`]),
);
const IRREGULAR: Record<string, string> = {
  made: "make", makes: "make", gave: "give", given: "give", gives: "give", took: "take", taken: "take", brought: "bring", built: "build", led: "lead", leads: "lead", grew: "grow", grown: "grow", rose: "rise", risen: "rise", fell: "fall", fallen: "fall", went: "go", goes: "go", has: "have", had: "have", held: "hold", kept: "keep", drove: "drive", driven: "drive", began: "begin", broke: "break", met: "meet", fought: "fight", won: "win", lost: "lose", sold: "sell", bought: "buy", paid: "pay", sank: "sink", froze: "freeze", spent: "spend", taught: "teach", thought: "think", ran: "run", sent: "send", spread: "spread", split: "split", sets: "set", read: "read", reads: "read", became: "become", becomes: "become",
};

function baseVerb(w: string): string | null {
  const x = w.toLowerCase();
  if (IRREGULAR[x]) return IRREGULAR[x];
  if (VERB_TYPE[x] || OTHER_VERBS.has(x)) return x;
  const tries = [
    x.replace(/ies$/, "y"), x.replace(/es$/, ""), x.replace(/s$/, ""),
    x.replace(/ied$/, "y"), x.replace(/ed$/, ""), x.replace(/d$/, ""), x.replace(/(.)\1ed$/, "$1"),
    x.replace(/ing$/, ""), x.replace(/ing$/, "e"), x.replace(/(.)\1ing$/, "$1"),
  ];
  for (const t of tries) if (t !== x && (VERB_TYPE[t] || OTHER_VERBS.has(t))) return t;
  return null;
}

// ---------- normalising ----------

function singular(w: string): string {
  const x = w.toLowerCase();
  if (x.length <= 3 || /(ss|us|is|sis|ics)$/.test(x)) return x;
  if (/ies$/.test(x)) return x.slice(0, -3) + "y";
  if (/(sh|ch|x|z|sses)es$/.test(x) || /sses$/.test(x)) return x.slice(0, -2);
  if (/(lus|rus|tus|mus|nus|pus|bus)es$/.test(x)) return x.slice(0, -2); // surpluses, viruses
  if (/s$/.test(x)) return x.slice(0, -1);
  return x;
}
const keyOf = (phrase: string) => phrase.toLowerCase().replace(/[’']s\b/g, "").split(/\s+/).filter(Boolean).map(singular).join(" ");
/** Describing words that aren't part of an idea's name: "a higher price" is about "price". */
const QUALIFIERS = new Set("higher lower more less greater larger smaller bigger big small large high low current main certain different various total overall".split(" "));
const MODALS = new Set("can could may might will would should must also often usually always never sometimes then still not".split(" "));
const NEGATIONS = new Set("no not never without none neither nor cannot".split(" "));
const capFirst = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "the sun heats water" -> "The sun heats water." (a definition's body as a sentence). */
function asSentence(s: string): string {
  const t = capFirst(s.trim());
  return /[.!?]$/.test(t) ? t : `${t}.`;
}

// ---------- structure ----------

interface Section {
  heading: string;
  /** Sentences, each with the defined term it belongs to (a "Term: …" line), if any. */
  sentences: { text: string; term?: string }[];
  /** "blood → arteries → capillaries": steps written with arrows. */
  chains: string[][];
}

const DEF_RE = /^([A-Za-z][\w'’()/-]*(?:\s+[\w'’()/-]+){0,4})\s*(?::|\s[-–—]\s|\s*=\s|\s*-+>\s|\s*→\s)\s*(.{6,})$/;

/** "Example: …", "Note: …" label a line; they aren't ideas. */
const LABEL_WORDS = /^(e\.?g|example|examples|note|notes|tip|remember|summary|key points?|definition|answer|question|q|a|hint|important|nb|ps|see|also|why|how|what|then|so|but|because)$/i;

function isHeading(line: string, next: string | undefined): boolean {
  if (/^#{1,6}\s+\S/.test(line)) return true;
  if (/^[-*•]/.test(line)) return false;
  const t = line.replace(/:$/, "").trim();
  const words = t.split(/\s+/);
  if (!t || words.length > 9 || /[.!?;,]$/.test(t) || /:\s/.test(t)) return false;
  // A short line followed by more notes, or one ending in a colon.
  return line.trim().endsWith(":") || (next !== undefined && next.trim().length > 0);
}

export function sections(notes: string): Section[] {
  const lines = notes.replace(/\r/g, "").split("\n").map((l) => l.trim());
  const out: Section[] = [];
  let cur: Section = { heading: "", sentences: [], chains: [] };
  const push = () => {
    if (cur.sentences.length || cur.heading) out.push(cur);
  };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw) continue;
    const next = lines.slice(i + 1).find((l) => l);
    if (isHeading(raw, next)) {
      push();
      cur = { heading: tidyHeading(raw), sentences: [], chains: [] };
      continue;
    }
    let line = raw.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "");
    // ALL-CAPS notes read as normal text ("PLANTS MAKE GLUCOSE" -> "Plants make glucose").
    const letters = line.replace(/[^A-Za-z]/g, "");
    if (letters.length >= 12 && line.split(/\s+/).length >= 3 && letters.replace(/[^A-Z]/g, "").length / letters.length > 0.8)
      line = line.toLowerCase().replace(/(^|[.!?:]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
    // "Q: What is osmosis?" then "A: …": a definition of osmosis.
    const qa = line.match(/^(?:q|question)\s*[:.)-]\s*(.+\?)\s*$/i);
    const ans = qa ? lines.slice(i + 1).find((l) => l)?.match(/^(?:a|answer|ans)\s*[:.)-]\s*(.+)$/i) : null;
    if (qa && ans) {
      const what = qa[1].match(/^what (?:is|are|was|were|does .+ mean by)\s+(?:an?\s+|the\s+)?(.{2,40}?)\??$/i);
      for (const sn of splitSentences(ans[1])) cur.sentences.push({ text: sn, term: what?.[1].trim() });
      i = lines.indexOf(lines.slice(i + 1).find((l) => l)!, i + 1);
      continue;
    }
    // Two or more arrows are steps in order, not a definition.
    if ((line.match(/->|→|=>/g) ?? []).length >= 2) {
      const steps = line.split(/\s*(?:->|→|=>)\s*/).filter(Boolean);
      cur.chains.push(steps);
      cur.sentences.push({ text: steps.join(", then ") + "." });
      continue;
    }
    const def = line.match(DEF_RE);
    const term =
      def && !/\b(is|are|was|were)\b/i.test(def[1]) && def[1].split(/\s+/).length <= 5 && !LABEL_WORDS.test(def[1].trim())
        ? def[1].replace(/^the\s+/i, "").trim()
        : undefined;
    const body = term ? def![2] : line;
    for (const s of splitSentences(body)) cur.sentences.push({ text: s, term });
  }
  push();
  return out;
}

/** "lecture 5 - immune system" -> "Immune system"; "## Week 3: Cells" -> "Cells". */
function tidyHeading(raw: string): string {
  const h = raw
    .replace(/^#+\s*/, "")
    .replace(/:$/, "")
    .replace(/^(lecture|lec|week|chapter|ch|unit|topic|section|part|lesson|module)\.?\s*\d+[a-z]?\s*[-–—:.]?\s*/i, "")
    .trim();
  return capFirst(h || raw.replace(/^#+\s*/, "").trim());
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\b(e\.g|i\.e|etc|approx|vs|cf|Dr|Mr|Mrs|Ms|St|No)\.\s/g, "$1\u2024 ") // not sentence ends
    .split(/(?<=[.!?])\s+(?=\S)/)
    .map((x) => x.replace(/\u2024/g, "."))
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

// ---------- tagging ----------

interface Tok {
  w: string; // as written
  lw: string; // lower case
  verb: string | null; // base verb when used as a verb here
  stop: boolean;
  /** Punctuation right after: 0 none, 1 comma, 2 a stronger break (; : brackets). */
  end: 0 | 1 | 2;
}

const PREPS = new Set("in on at of for from with by into onto during near inside within across through under over between among about".split(" "));
/** Verbs that send something "into" or "to" something else. */
const INTO_VERBS = new Set("turn change convert split divide become lead break develop grow flow return move pass go feed".split(" "));

export function tokenize(s: string): Tok[] {
  const raw = s.match(/[A-Za-z][A-Za-z0-9'’-]*|\d+(?:[.,]\d+)?|[,;:()]/g) ?? [];
  const toks: Tok[] = [];
  for (const r of raw) {
    if (/^[,;:()]$/.test(r)) {
      if (toks.length) toks[toks.length - 1].end = r === "," ? Math.max(toks[toks.length - 1].end, 1) as 1 | 2 : 2;
      continue;
    }
    const lw = r.toLowerCase();
    toks.push({ w: r, lw, verb: null, stop: STOP.has(lw), end: 0 });
  }
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const b = baseVerb(t.lw);
    const prev = toks[i - 1];
    const next = toks[i + 1];
    if (!b && !t.stop && t.lw.length > 4 && prev && !DETERMINERS.has(prev.lw)) {
      // Unknown "-ed" verbs after their subject or "was/were/had" ("crowds stormed", "was abolished"),
      // and "-ing" verbs after "by/after/while" or a comma ("by exposing it", ", producing two cells").
      const ed = /[^e]ed$|[^aeiou]ed$/.test(t.lw) && (["was", "were", "had", "has", "have", "been", "be", "is", "are"].includes(prev.lw) || (!prev.stop && !prev.end && /^[a-z]/.test(t.w) && !!next && DETERMINERS.has(next.lw)));
      const ing = /ing$/.test(t.lw) && (["by", "after", "before", "while", "when", "without", "from"].includes(prev.lw) || prev.end === 1);
      if (ed || ing) {
        t.verb = t.lw.replace(/(ed|ing)$/, "");
        continue;
      }
    }
    if (!b || t.stop) continue;
    // After "the", "a", "of", "in"… it's a noun: "the supply", "a cycle".
    if (prev && !prev.end && (DETERMINERS.has(prev.lw) || PREPS.has(prev.lw)) && NOUN_OR_VERB.has(t.lw)) continue;
    // "supply and demand" (a noun) vs "contains DNA and controls the cell" (a verb).
    if (prev && (prev.lw === "and" || prev.lw === "or") && NOUN_OR_VERB.has(t.lw) && (!next || t.end || (next.stop && !DETERMINERS.has(next.lw)) || baseVerb(next.lw))) continue;
    if (prev && DETERMINERS.has(prev.lw)) continue;
    // A noun-or-verb word right before a verb is the subject: "supply meets demand", "nuclear charge increases across…".
    const next2 = toks[i + 2];
    if (NOUN_OR_VERB.has(t.lw) && next && !t.end && baseVerb(next.lw) && (!NOUN_OR_VERB.has(next.lw) || !next2 || next.end || next2.stop)) continue;
    // "the net positive charge from…": a describing word, then a noun-or-verb without "-s", then a small word.
    if (NOUN_OR_VERB.has(t.lw) && !/s$/.test(t.lw) && prev && !prev.stop && !prev.verb && !prev.end && (!next || t.end || next.stop)) continue;
    // "-ing"/"-ed" words before a noun describe it ("cooling water", "stored water").
    if (/(ing|ed)$/.test(t.lw) && (!prev || prev.stop || prev.end) && next && !next.stop && !baseVerb(next.lw)) continue;
    t.verb = b;
  }
  // "needed to remove", "raced to build": the word after "to" following a verb is a verb too.
  for (let i = 2; i < toks.length; i++) {
    const t = toks[i];
    if (t.verb || t.stop || toks[i - 1].lw !== "to" || /^[A-Z]/.test(t.w)) continue;
    const before = toks[i - 2];
    if (before.verb || /ed$/.test(before.lw)) t.verb = baseVerb(t.lw) ?? t.lw;
  }
  return toks;
}

interface Phrase {
  text: string;
  start: number;
  end: number;
  det?: string;
}

/** Noun phrases in a sentence: runs of content words, joined across "of" ("rate of photosynthesis"). */
export function phrases(toks: Tok[]): Phrase[] {
  const out: Phrase[] = [];
  const content = (x: Tok) => !x.stop && !x.verb && !isAdverb(x) && !/^\d/.test(x.lw) && !MATH.has(x.lw);
  let i = 0;
  while (i < toks.length) {
    if (!content(toks[i])) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < toks.length && !toks[j].end && content(toks[j + 1])) j++;
    // "rate of photosynthesis", "assassination of Archduke Franz Ferdinand"
    if (j + 2 < toks.length && !toks[j].end && !toks[j + 1].end && toks[j + 1].lw === "of" && content(toks[j + 2]) && j - i < 2) {
      let k = j + 2;
      while (k + 1 < toks.length && !toks[k].end && content(toks[k + 1]) && k - i < 5) k++;
      j = k;
    }
    const det = i > 0 && DETERMINERS.has(toks[i - 1].lw) ? toks[i - 1].lw : undefined;
    let words = toks.slice(i, j + 1).map((x) => x.w);
    while (words.length > 1 && QUALIFIERS.has(words[0].toLowerCase())) words = words.slice(1);
    // Keep the head of long runs ("large central vacuole").
    if (words.length > 4 && !words.includes("of")) words = words.slice(-3);
    if (!(words.length === 1 && QUALIFIERS.has(words[0].toLowerCase()))) out.push({ text: words.join(" "), start: i, end: j, det });
    i = j + 1;
  }
  return out;
}

/** Words that join quantities, not name them: "mass times acceleration". */
const MATH = new Set("times plus minus divided multiplied over squared cubed equals equal".split(" "));

/** Nouns that end in "-ly" like adverbs do. */
const LY_NOUNS = new Set("supply family assembly anomaly monopoly oligopoly butterfly ally rally reply jelly belly lily fly july italy sicily mongoly polly folly bully dolly gully tally".split(" "));
function isAdverb(t: Tok): boolean {
  return /ly$/.test(t.lw) && t.lw.length > 4 && !LY_NOUNS.has(t.lw) && !/^[A-Z]/.test(t.w);
}

/** The idea a step names: its last noun phrase ("Heart pumps blood" -> "blood"). */
function stepName(step: string): string {
  const ps = phrases(tokenize(step));
  return ps[ps.length - 1]?.text ?? "";
}

/** Is this phrase the subject of a new clause (a verb follows it)? "…proteins, smooth ER makes lipids". */
function startsClause(toks: Tok[], p: Phrase): boolean {
  let n = p.end + 1;
  while (n < toks.length && MODALS.has(toks[n].lw)) n++;
  return !toks[p.end].end && !!toks[n]?.verb;
}

interface Role {
  v: number;
  verb: string;
  /** Index into the sentence's phrases, -1 when the clause has none (it starts with the verb). */
  subj: number;
  /** The verb shares its subject with the one before ("…absorb water and release vapor"). */
  coordinated: boolean;
  /** "to turn…": the subject is the sentence's own. */
  infinitive: boolean;
  negated: boolean;
  objs: number[];
  into: number;
}

/** Who does what to what, per verb. */
export function roles(toks: Tok[], ps: Phrase[]): Role[] {
  const out: Role[] = [];
  for (let v = 0; v < toks.length; v++) {
    const verb = toks[v].verb;
    if (!verb) continue;
    const back = (n: number) => toks[v - n]?.lw ?? "";
    let m = 1;
    while (MODALS.has(back(m)) && !toks[v - m - 1]?.end) m++;
    const coordinated = (back(m) === "and" || back(m) === "or") && out.length > 0;
    // "to turn…", and ", producing two cells": the subject is the sentence's own.
    const infinitive = back(1) === "to" || (toks[v - 1]?.end === 1 && /ing$/.test(toks[v].lw));
    const negated = [back(1), back(2)].some((w) => NEGATIONS.has(w));
    // Subject: the nearest phrase before the verb in its clause, walking back over "in the Balkans", "by Gavrilo Princip".
    let subj = -1;
    if (!coordinated && !infinitive) {
      let k = -1;
      for (let i = ps.length - 1; i >= 0; i--)
        if (ps[i].end < v) {
          k = i;
          break;
        }
      if (k >= 0 && !toks.slice(ps[k].end, v).some((t) => t.end) && !toks.slice(ps[k].end + 1, v).some((t) => t.verb || t.lw === "and" || t.lw === "or" || t.lw === "which" || t.lw === "that" || t.lw === "who")) {
        while (k > 0) {
          const gap = toks.slice(ps[k - 1].end + 1, ps[k].start);
          if (toks[ps[k - 1].end].end) break;
          const viaPrep = gap.some((t) => PREPS.has(t.lw)) && gap.every((t) => PREPS.has(t.lw) || DETERMINERS.has(t.lw) || /^\d/.test(t.lw));
          // "…colonies in Africa and Asia created…": "and Asia" belongs to "in Africa".
          const viaAnd = gap.length > 0 && gap.every((t) => t.lw === "and" || t.lw === "or" || DETERMINERS.has(t.lw)) && PREPS.has(toks[ps[k - 1].start - 1]?.lw ?? "");
          if (!viaPrep && !viaAnd) break;
          k--;
        }
        subj = k;
      }
    }
    // Objects: the first phrase after the verb, and any listed with it ("ATP and NADPH", "rain, snow and hail").
    const objs: number[] = [];
    let into = -1;
    const after = ps.map((p, i) => ({ p, i })).filter((x) => x.p.start > v);
    for (let n = 0; n < after.length; n++) {
      const { p, i } = after[n];
      const from = n === 0 ? v + 1 : after[n - 1].p.end + 1;
      const gap = toks.slice(from, p.start);
      if (gap.some((t) => t.verb || NEGATIONS.has(t.lw))) break;
      if (gap.some((t) => (t.lw === "into" || t.lw === "to") && INTO_VERBS.has(verb))) {
        into = i;
        break;
      }
      if (n === 0) {
        if (toks.slice(v, p.start).some((t) => t.end)) break;
        if (gap.some((t) => PREPS.has(t.lw))) break; // "falls as rain", "takes place in the stroma", "moving across a membrane"
      } else {
        const prevEnd = toks[after[n - 1].p.end].end;
        if (prevEnd === 2) break;
        const joined = gap.every((t) => t.lw === "and" || t.lw === "or" || DETERMINERS.has(t.lw));
        if (!joined || (!prevEnd && !gap.length) || startsClause(toks, p)) break;
        if (!prevEnd && !gap.some((t) => t.lw === "and" || t.lw === "or")) break;
        // ", and Germany and Britain raced…": a new clause, not more objects.
        if (prevEnd === 1 && gap.some((t) => t.lw === "and" || t.lw === "or")) {
          let n2 = p.end + 1;
          let verbAhead = false;
          for (; n2 < toks.length; n2++) {
            if (toks[n2].verb) verbAhead = true;
            if (toks[n2].end || verbAhead) break;
          }
          if (verbAhead) break;
        }
      }
      objs.push(i);
    }
    out.push({ v, verb, subj, coordinated, infinitive, negated, objs, into });
  }
  // Shared subjects: "and release" takes "absorb"'s subject; "to turn" takes the sentence's first one.
  for (let i = 0; i < out.length; i++) {
    const r = out[i];
    if (r.coordinated && i > 0) r.subj = out[i - 1].subj;
    if (r.infinitive) r.subj = [...out.slice(0, i)].reverse().find((x) => !x.infinitive)?.subj ?? -1;
  }
  return out;
}

const ACRONYM = /^[A-Z][A-Za-z]*[A-Z][A-Za-z0-9]*$/; // ATP, NADPH, mRNA, DNA

// ---------- the reader ----------

interface Candidate {
  label: string;
  key: string;
  score: number;
  defined: boolean;
  /** Every time it was named it came after "the/this/these" ("the war"): likely a short name for a longer idea. */
  detOnly: boolean;
  /** Named by a heading ("Cell" in "Cell organelles"): always kept. */
  pinned?: boolean;
  description: string;
  quote: string;
  sections: Set<number>;
  firstAt: number;
}

/** What a heading says about its items: "Causes of X", "Cell organelles", "Plant vs animal cells", "Water cycle". */
function headingShape(h: string): { kind: "causes" | "effects" | "types" | "examples" | "parts" | "uses" | "steps" | "compare" | "none"; target?: string; other?: string } {
  const of = h.match(/^(?:the\s+)?(causes|reasons|effects|consequences|results|types|kinds|examples|parts|components|structures?|functions|uses|stages|steps|phases)\s+(?:of|for|in)\s+(.+)$/i);
  if (of) {
    const k = of[1].toLowerCase();
    const kind = /^(causes|reasons)/.test(k) ? "causes" : /^(effects|consequences|results)/.test(k) ? "effects" : /^(types|kinds)/.test(k) ? "types" : /^examples/.test(k) ? "examples" : /^(parts|components|structure)/.test(k) ? "parts" : /^(functions|uses)/.test(k) ? "uses" : "steps";
    return { kind, target: of[2] };
  }
  const vs = h.match(/^(.+?)\s+(?:vs\.?|versus|compared with|compared to)\s+(.+)$/i);
  if (vs) {
    let [a, b] = [vs[1].trim(), vs[2].trim()];
    const [wa, wb] = [a.split(/\s+/), b.split(/\s+/)];
    if (wa.length === 1 && wb.length > 1) a = `${a} ${wb[wb.length - 1]}`; // "Plant vs animal cells" -> "Plant cells"
    if (wb.length === 1 && wa.length > 1) b = `${b} ${wa[wa.length - 1]}`;
    return { kind: "compare", target: a, other: b };
  }
  const tail = h.match(/^(.+?)\s+(organelles|parts|components|structures?|anatomy|types|stages|steps|phases|cycle|process)$/i);
  if (tail) {
    const k = tail[2].toLowerCase();
    if (/organelles|parts|components|structure|anatomy/.test(k)) return { kind: "parts", target: tail[1] };
    if (/types/.test(k)) return { kind: "types", target: tail[1] };
    return { kind: "steps" };
  }
  return { kind: "none" };
}

export function readNotes(notes: string, title?: string): { title: string; maps: HMap[] } {
  const secs = sections(notes);
  const cands = new Map<string, Candidate>();
  let order = 0;
  const cleanLabel = (label: string) => label.replace(/^(the|a|an)\s+/i, "").replace(/[’']s$/, "").replace(/[^\w\s'’()/-]/g, "").trim();
  const add = (label: string, si: number, weight: number, sentence: string, opts: { defined?: boolean; description?: string; det?: string; pinned?: boolean } = {}) => {
    const clean = cleanLabel(label);
    const key = keyOf(clean);
    if (!key || clean.length < 2 || key.split(" ").every((w) => VAGUE.has(w) || STOP.has(w))) return;
    if (clean.split(/\s+/).length > 6) return;
    const c = cands.get(key) ?? { label: capFirst(clean), key, score: 0, defined: false, detOnly: true, description: "", quote: "", sections: new Set<number>(), firstAt: order++ };
    c.score += weight;
    c.sections.add(si);
    if (opts.pinned) c.pinned = true;
    if (!opts.det || !["the", "this", "these", "those"].includes(opts.det)) c.detOnly = false;
    if (opts.defined && !c.defined) {
      c.defined = true;
      c.detOnly = false;
      c.label = capFirst(clean);
      c.description = opts.description ?? sentence;
      c.quote = sentence;
    } else if (!c.description && sentence.split(/\s+/).length >= 5) {
      c.description = sentence;
      c.quote = sentence;
    }
    cands.set(key, c);
  };

  const tagged = secs.map((sec) =>
    sec.sentences.map((s) => {
      const toks = tokenize(s.text);
      const ps = phrases(toks);
      return { ...s, toks, ps, roles: roles(toks, ps) };
    }),
  );
  const shapes = secs.map((sec) => headingShape(sec.heading));

  secs.forEach((sec, si) => {
    // The heading's own ideas ("World War I" in "Causes of World War I").
    const sh = shapes[si];
    if (sh.target) add(sh.target, si, 4, sec.heading, { pinned: true });
    if (sh.other) add(sh.other, si, 4, sec.heading, { pinned: true });
    // Arrow steps: the thing named at the end of each step ("Heart pumps blood" -> "blood").
    for (const chain of sec.chains) for (const step of chain) {
      const last = stepName(step);
      if (last) add(last, si, 3, chain.join(" → "), { pinned: true });
    }
    tagged[si].forEach((s, idx) => {
      const where = s.term ? `${s.term}: ${s.text}` : s.text;
      if (s.term) add(s.term, si, 6, where, { defined: true, description: asSentence(s.text) });
      // "Chlorophyll is the green pigment…": a definition in prose.
      const isDef = s.text.match(/^(?:the\s+)?([A-Za-z][\w'’-]*(?:\s+[\w'’-]+){0,3}?)\s+(?:is|are|refers to|means)\s+(?:a|an|the|when|how|where)\b/i);
      if (!s.term && isDef && !STOP.has(isDef[1].toLowerCase())) add(isDef[1], si, 5, s.text, { defined: true, description: s.text });
      const bonus = new Map<number, number>();
      for (const r of s.roles) {
        if (r.subj >= 0) bonus.set(r.subj, (bonus.get(r.subj) ?? 0) + (idx === 0 ? 3 : 2)); // a section's first subject is its topic
        if (VERB_TYPE[r.verb] || r.into >= 0) for (const o of [...r.objs, r.into]) if (o >= 0) bonus.set(o, (bonus.get(o) ?? 0) + 1);
      }
      s.ps.forEach((p, k) => {
        const words = p.text.split(/\s+/);
        const proper = words.length > 1 && words.every((w) => /^[A-Z]/.test(w)) && p.start > 0;
        const w = 1 + (bonus.get(k) ?? 0) + (words.some((x) => ACRONYM.test(x)) ? 1.5 : 0) + (proper ? 1 : 0) + (words.length >= 2 ? 0.5 : 0);
        add(p.text, si, w, asSentence(s.text), { det: p.det });
      });
    });
  });

  // "the war", "these reactions": a short name for a longer idea ("World War I", "light-dependent reactions").
  for (const [k, c] of cands) {
    if (c.defined || c.pinned || k.includes(" ") || !c.detOnly) continue;
    const longer = [...cands.values()].filter((o) => o !== c && o.key.split(" ").includes(k));
    if (longer.length === 1) {
      longer[0].score += c.score;
      cands.delete(k);
    }
  }
  // An idea needs to be defined, named twice, be the subject or object of a sentence, or be an acronym.
  for (const [k, c] of cands) {
    const keep = c.defined || c.score >= 2 || c.label.split(/\s+/).some((x) => ACRONYM.test(x));
    if (!keep) cands.delete(k);
  }
  // A one-word idea that is nearly always part of a longer one ("vapor" in "water vapor") isn't its own idea.
  for (const [k, c] of cands) {
    if (c.defined || c.pinned || k.includes(" ")) continue;
    const longer = [...cands.values()].filter((o) => o !== c && o.key.split(" ").includes(k));
    if (longer.length && longer.reduce((n, o) => n + o.score, 0) >= c.score * 2) cands.delete(k);
  }

  // Concept lookup in a sentence: longest match first, by normalised words.
  const known = [...cands.values()].sort((a, b) => b.key.split(" ").length - a.key.split(" ").length);
  const mentionsIn = (toks: Tok[]) => {
    const keys = toks.map((t) => singular(t.lw.replace(/[’']s$/, "")));
    const hits: { c: Candidate; start: number; end: number }[] = [];
    const used = new Set<number>();
    for (const c of known) {
      const ck = c.key.split(" ");
      for (let i = 0; i + ck.length <= keys.length; i++) {
        if (ck.every((w, j) => keys[i + j] === w) && !ck.some((_, j) => used.has(i + j))) {
          hits.push({ c, start: i, end: i + ck.length - 1 });
          ck.forEach((_, j) => used.add(i + j));
        }
      }
    }
    return hits.sort((a, b) => a.start - b.start);
  };
  const byLabel = (label?: string) => (label ? cands.get(keyOf(cleanLabel(label))) : undefined);

  // ---------- connections ----------
  const links: (HLink & { si: number })[] = [];
  let said = "";
  const addLink = (a: Candidate | undefined, b: Candidate | undefined, type: LinkType, si: number) => {
    if (!a || !b || a === b) return;
    if (links.some((l) => (l.from === a.label && l.to === b.label) || (l.from === b.label && l.to === a.label))) return;
    links.push({ from: a.label, to: b.label, type, si, evidence: said });
  };

  secs.forEach((sec, si) => {
    let lastSubject: Candidate | undefined;
    for (const s of tagged[si]) {
      const { toks, ps } = s;
      said = s.term ? `${s.term}: ${s.text}` : s.text;
      const hits = mentionsIn(toks);
      const term = byLabel(s.term);
      const conceptOf = (i: number): Candidate | undefined => {
        const p = ps[i];
        if (!p) return undefined;
        // "the war" in a section about "World War I" means that war.
        if (p.det === "the" && p.end === p.start) {
          const head = singular(toks[p.end].lw);
          const named = known.filter((c) => c.pinned && c.key.split(" ").length > 1 && c.key.split(" ").includes(head));
          if (named.length === 1) return named[0];
        }
        const inside = hits.filter((h) => h.start >= p.start && h.end <= p.end);
        // The head of the phrase wins: "slavic nationalism" -> Nationalism, "rate of photosynthesis" -> Photosynthesis.
        if (inside.length) return inside[inside.length - 1].c;
        // "the war", "these reactions": the one idea whose name has that word.
        if (p.det && ["the", "these", "this", "those"].includes(p.det) && p.end - p.start < 2) {
          const head = singular(toks[p.end].lw);
          const found = known.filter((c) => c.key.split(" ").length > 1 && c.key.split(" ").includes(head));
          if (found.length === 1) return found[0];
        }
        return undefined;
      };
      // "It", "they", "these" at the start point back at the term being defined or the last subject.
      const pronoun = /^(it|they|this|these)\b/i.test(s.text) ? (term ?? lastSubject) : undefined;

      // "When demand rises…, the price increases": a trend between two quantities.
      const cond = s.text.match(/^(?:when|if|as)\s+(.+?),\s*(.+)$/i);
      if (cond) {
        const c1 = tokenize(cond[1]);
        const c2 = tokenize(cond[2]);
        const h1 = mentionsIn(c1)[0]?.c;
        const h2 = mentionsIn(c2)[0]?.c;
        const dir = (ts: Tok[]) => {
          const v = ts.find((t) => t.verb)?.verb;
          return v && ["increase", "rise", "grow", "raise", "boost"].includes(v) ? 1 : v && ["decrease", "fall", "drop", "reduce", "lower", "shrink"].includes(v) ? -1 : 0;
        };
        const d1 = dir(c1), d2 = dir(c2);
        if (h1 && h2 && d1 && d2) addLink(h1, h2, d1 * d2 > 0 ? "increases" : "decreases", si);
      }
      // "A shortage happens when demand is greater than supply": the condition leads to the thing.
      const when = s.text.match(/^(.+?)\s+(?:happens|occurs|forms|results|starts|begins)\s+when\s+(.+)$/i);
      if (when) addLink(mentionsIn(tokenize(when[2]))[0]?.c, mentionsIn(tokenize(when[1]))[0]?.c, "leads_to", si);

      for (const r of s.roles) {
        if (r.negated) continue;
        // No subject phrase in the clause: the term being defined ("Ribosomes: make proteins"), or "it/they".
        let subj = r.subj >= 0 ? conceptOf(r.subj) : (term ?? pronoun);
        // "…that absorbs light": in "X is the pigment that absorbs light", X does it.
        const rel = toks[r.v - 1]?.lw;
        if (r.subj < 0 && (rel === "that" || rel === "which" || rel === "who") && s.roles[0]?.verb && ["is", "are", "be"].includes(s.roles[0].verb)) subj = conceptOf(s.roles[0].subj) ?? term;
        else if (r.subj < 0 && (rel === "that" || rel === "which" || rel === "who")) subj = undefined;
        if (r.subj >= 0 && !subj && /^(it|they|this|these)$/.test(toks[ps[r.subj].start - 1]?.lw ?? "")) subj = term ?? pronoun;
        const type = VERB_TYPE[r.verb];
        const objs = r.objs.map(conceptOf).filter((c): c is Candidate => !!c);
        // "Shielding increases down a group", "pressure rises with depth": moving along the second changes the first.
        const trend = ["increase", "rise", "grow"].includes(r.verb) ? "increases" : ["decrease", "fall", "drop", "shrink"].includes(r.verb) ? "decreases" : null;
        if (trend && subj && !r.objs.length) {
          const prep = toks[r.v + 1];
          if (prep && ["across", "down", "along", "with", "over", "up"].includes(prep.lw)) {
            const along = ps.findIndex((p) => p.start > r.v + 1 && p.start <= r.v + 3);
            const by = along >= 0 ? conceptOf(along) : undefined;
            if (by) addLink(by, subj, trend as LinkType, si);
          }
          continue;
        }
        if (r.into >= 0) {
          const target = conceptOf(r.into);
          const actor = term ?? subj;
          if (["split", "divide", "break"].includes(r.verb)) addLink(target, actor, "is_part_of", si); // "Europe was split into the Triple Entente…"
          else if (["turn", "change", "convert", "become", "develop", "grow"].includes(r.verb)) {
            addLink(actor, target, "produces", si);
            for (const o of objs) addLink(o, target, "leads_to", si); // "turn carbon dioxide into glucose"
          } else addLink(actor, target, "leads_to", si); // "flows into streams", "leads to war"
          continue;
        }
        if (!type || !subj) continue;
        if (type === "is_part_of") {
          for (const o of objs) addLink(o, subj, "is_part_of", si); // "the nucleus contains DNA" -> DNA is part of the nucleus
          continue;
        }
        for (const o of objs.slice(0, 4)) addLink(subj, o, type, si);
      }
      const first = s.roles[0] && s.roles[0].subj >= 0 ? conceptOf(s.roles[0].subj) : undefined;
      lastSubject = first ?? term ?? lastSubject;
    }

    for (const chain of sec.chains) {
      said = chain.join(" → ");
      const names = chain.map(stepName).map((n) => byLabel(n));
      for (let i = 1; i < names.length; i++) addLink(names[i - 1], names[i], "leads_to", si);
    }

    // The heading says how the items relate.
    const sh = shapes[si];
    said = sec.heading;
    const items = [...new Set(tagged[si].map((s) => byLabel(s.term)).filter((c): c is Candidate => !!c))];
    const target = byLabel(sh.target);
    for (const it of items) {
      if (sh.kind === "causes") addLink(it, target, "causes", si);
      else if (sh.kind === "effects") addLink(target, it, "causes", si);
      else if (sh.kind === "types") addLink(it, target, "is_a", si);
      else if (sh.kind === "examples") addLink(it, target, "example_of", si);
      else if (sh.kind === "parts") addLink(it, target, "is_part_of", si);
      else if (sh.kind === "uses") addLink(target, it, "used_for", si);
    }
    if (sh.kind === "steps") for (let i = 1; i < items.length; i++) addLink(items[i - 1], items[i], "leads_to", si);
    if (sh.kind === "compare") addLink(byLabel(sh.target), byLabel(sh.other), "similar_to", si);
    // Defined terms in a row whose meanings share an idea are steps in order ("…water vapor" then "as water vapor rises…").
    // Not when the heading already said how they relate, and not through an idea every item mentions ("water").
    if (sh.kind === "none" && items.length >= 3) {
      const ideasOf = items.map((it) => new Set(mentionsIn(tokenize(it.description)).map((x) => x.c.key)));
      const common = (k: string) => ideasOf.filter((set) => set.has(k)).length >= Math.max(2, items.length / 2);
      for (let i = 1; i < items.length; i++) {
        const shared = [...ideasOf[i]].some((k) => ideasOf[i - 1].has(k) && !common(k) && k !== items[i].key && k !== items[i - 1].key);
        if (shared) addLink(items[i - 1], items[i], "leads_to", si);
      }
    }
  });

  // ---------- maps: one per section (small sections join the one before) ----------
  const linked = (c: Candidate) => links.some((l) => l.from === c.label || l.to === c.label);
  const rank = (c: Candidate) => (c.defined ? 100 : 0) + (linked(c) ? 50 : 0) + c.score;
  const groups: { title: string; si: number[] }[] = [];
  secs.forEach((sec, si) => {
    const n = [...cands.values()].filter((c) => c.sections.has(si)).length;
    if (!n) return;
    if (groups.length && n < 3) groups[groups.length - 1].si.push(si);
    else groups.push({ title: sec.heading, si: [si] });
  });
  const docTitle = (title?.trim() || (secs[0]?.heading ?? "")).trim();
  const sec0 = (si: number) => secs[si]?.heading ?? "";
  const leadSubjOf = (si: number) => {
    const lead = tagged[si]?.[0];
    return lead?.roles[0] && lead.roles[0].subj >= 0 ? cands.get(keyOf(cleanLabel(lead.ps[lead.roles[0].subj].text))) : undefined;
  };
  const maps: HMap[] = [];
  for (const g of groups) {
    const inGroup = [...cands.values()].filter((c) => g.si.some((s) => c.sections.has(s)));
    // Connections between the ideas the notes are about (defined, or named by a heading) come first; side details
    // ("European powers built armies") are dropped when there are enough of those to study.
    const anchor = (label: string) => {
      const c = [...cands.values()].find((x) => x.label === label);
      return c ? (c.defined ? 2 : 0) + (c.pinned ? 2 : 0) : 0;
    };
    const groupLinks = links.filter((l) => g.si.includes(l.si));
    const strong = groupLinks.filter((l) => anchor(l.from) + anchor(l.to) > 0);
    const kept = (strong.length >= 4 ? strong : groupLinks).sort((a, b) => anchor(b.from) + anchor(b.to) - (anchor(a.from) + anchor(a.to)));
    const inKept = (c: Candidate) => kept.some((l) => l.from === c.label || l.to === c.label);
    // Ideas with no connection and no definition are noise in a map.
    const useful = inGroup.filter((c) => c.defined || c.pinned || inKept(c));
    const pool = useful.length >= 3 ? useful : inGroup;
    const chosen = pool.sort((a, b) => rank(b) - rank(a) || a.firstAt - b.firstAt).slice(0, 12).sort((a, b) => a.firstAt - b.firstAt);
    if (chosen.length < 2) continue;
    const names = new Set(chosen.map((c) => c.label));
    const ls = kept.filter((l) => names.has(l.from) && names.has(l.to)).map(({ from, to, type, evidence }) => ({ from, to, type, evidence }));
    // Notes that tell a story state few connections: ask how each idea fits the topic instead.
    // Only for prose: a list of definitions already says what each idea is.
    const prose = !g.si.some((si) => tagged[si].some((x) => x.term));
    const topic = cands.get(keyOf(cleanLabel(g.title || docTitle))) ?? (prose && !g.title ? leadSubjOf(g.si[0]) : undefined);
    if (prose && ls.length < 3 && topic && names.has(topic.label)) {
      for (const c of chosen) {
        if (c === topic || ls.length >= 8 || ls.some((l) => l.from === c.label || l.to === c.label)) continue;
        ls.push({ from: c.label, to: topic.label, type: "is_part_of", evidence: c.quote });
      }
    }
    // A heading's idea ("Cell", "World War I") is described by what the notes list under it.
    for (const c of chosen) {
      if (!c.pinned || c.defined) continue;
      const into = (t: LinkType) => ls.filter((l) => l.to === c.label && l.type === t).map((l) => l.from);
      const parts = into("is_part_of"), causes = into("causes"), kinds = into("is_a"), examples = into("example_of");
      const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
      c.description = parts.length ? `Its parts: ${list(parts)}.` : causes.length ? `Caused by ${list(causes)}.` : kinds.length ? `Kinds: ${list(kinds)}.` : examples.length ? `Examples: ${list(examples)}.` : c.description;
      c.quote = sec0(g.si[0]);
    }
    // The topic sentence's subject names an untitled section ("Photosynthesis happens in…").
    const leadSubj = leadSubjOf(g.si[0]);
    maps.push({
      title: g.title || (groups.length === 1 ? docTitle : "") || leadSubj?.label || chosen[0].label,
      concepts: chosen.map((c) => ({ label: c.label, description: c.description || c.label, sourceQuote: (c.quote || c.description).split(/\s+/).slice(0, 20).join(" "), defined: c.defined })),
      links: ls.slice(0, 24),
    });
  }
  return { title: docTitle || maps[0]?.title || "My notes", maps: maps.slice(0, 8) };
}

/**
 * How to write an idea's name inside a sentence, judged from how the notes write it mid-sentence:
 * "the Calvin cycle", "ribosomes", "evaporation" (only ever at the start of a line), but "Germany" and "ATP".
 */
const EPONYMS = new Set("golgi calvin krebs newton darwin mendel einstein bohr pascal kepler hooke boyle charles ohm faraday maxwell euler pythagoras broca wernicke purkinje schwann kupffer langerhans fallopian eustachian".split(" "));
export function inline(label: string, notes: string): string {
  const words = label.split(/\s+/);
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = words.map(esc).join("\\s+");
  // Occurrences not at the start of a sentence or line.
  const mid = [...notes.matchAll(new RegExp(`(?<=[a-z0-9,;)][ \\t]+(?:\\w+[ \\t]+)?)(${pattern})`, "gi"))].map((m) => m[1]);
  const midCapital = mid.some((m) => /^[A-Z]/.test(m));
  const midLower = mid.some((m) => /^[a-z]/.test(m));
  let out = label;
  const proper = words.every((w) => /^[A-Z]/.test(w)) && words.length > 1; // "Triple Entente", "World War I"
  // Names built on a person or place stay capitalised: "Golgi apparatus", "European powers".
  const named = EPONYMS.has(words[0].toLowerCase()) || /^[A-Z][a-z]+(ean|ian|ese|ish)$/.test(words[0]);
  if (/^[A-Z][a-z]/.test(label) && !proper && !named && !(midCapital && !midLower)) out = label[0].toLowerCase() + label.slice(1);
  if (midCapital && !midLower) out = label;
  // "the Calvin cycle", "the nucleus": keep the article the notes use.
  const withThe = (notes.match(new RegExp(`\\bthe\\s+${pattern}\\b`, "gi")) ?? []).length;
  const all = (notes.match(new RegExp(`\\b${pattern}\\b`, "gi")) ?? []).length;
  if (withThe > 0 && withThe * 2 >= all) out = `the ${out}`;
  return out;
}

type ExtractShape = { title: string; subject: string; maps: { title: string; concepts: { label: string; description: string; sourceQuote: string }[]; links: { from: string; to: string; type: LinkType }[] }[] };

/**
 * Fill in what a model left out of its concept maps, from what the notes plainly say.
 * Small on-device models often name a few ideas and no connections at all; the reader above finds the
 * defined terms and the stated connections, so those are added (never removing anything the model wrote).
 * A model that already connects its ideas is left as it is.
 */
export function enrichExtract<T extends ExtractShape>(out: T, notes: string): T {
  const read = readNotes(notes);
  const ruleConcepts = read.maps.flatMap((m) => m.concepts);
  const ruleLinks = read.maps.flatMap((m) => m.links);
  if (!ruleConcepts.length) return out;
  const key = (l: string) => keyOf(l.replace(/^(the|a|an)\s+/i, ""));
  // "Causes of World War I" as an idea is the heading, not an idea: it means "World War I".
  const unheading = (l: string) => l.replace(/^(causes|effects|types|kinds|parts|stages|steps|examples|functions)\s+of\s+/i, "").trim() || l;
  let changed = false;
  // Sentence windows for grounding: a sentence with the term it defines and its section's heading, plus the sentence
  // before when it points back ("These reactions produce ATP").
  const secs = sections(notes);
  const windows: string[] = [];
  for (const sec of secs) {
    const texts = sec.sentences.map((x) => `${x.term ?? ""} ${x.text}`);
    sec.sentences.forEach((x, i) => {
      const back = i > 0 && /^(these|this|it|they|those|such)\b/i.test(x.text) ? texts[i - 1] : "";
      windows.push(`${back} ${texts[i]} ${sec.heading}`);
    });
  }
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z0-9][a-z0-9'-]*/g)?.map(singular) ?? []);
  const windowWords = windows.map(words);
  const allWords = words(notes);
  const named = (label: string) => {
    const ws = [...words(label.replace(/^(the|a|an)\s+/i, ""))].filter((w) => w.length > 2 && !STOP.has(w));
    return ws.length ? ws : null;
  };
  const rulePairs = new Set(ruleLinks.map((l) => [key(l.from), key(l.to)].sort().join("|")));
  const grounded = (a: string, b: string) => {
    // A connection the notes' own structure gives (steps under "Water cycle", causes under "Causes of…") is supported.
    if (rulePairs.has([key(a), key(b)].sort().join("|"))) return true;
    const wa = named(a), wb = named(b);
    // Labels the notes don't use word for word can't be judged this way: keep the link.
    if (!wa || !wb || !wa.every((w) => allWords.has(w)) || !wb.every((w) => allWords.has(w))) return true;
    return windowWords.some((ws) => wa.every((w) => ws.has(w)) && wb.every((w) => ws.has(w)));
  };
  // Short notes split into several two- or three-idea maps (the prompt asks for one): one map, so the ideas
  // that connect across them can be joined.
  let source = out.maps;
  const total = source.reduce((n, m) => n + m.concepts.length, 0);
  if (source.length > 1 && source.every((m) => m.concepts.length <= 3) && total <= 15) {
    source = [{ title: out.title || source[0].title, concepts: source.flatMap((m) => m.concepts), links: source.flatMap((m) => m.links) }];
    changed = true;
  }
  const maps = source.map((m) => {
    const concepts = m.concepts.map((c) => {
      const label = unheading(c.label);
      if (label !== c.label) changed = true;
      return { ...c, label };
    });
    const names = new Set(concepts.map((c) => key(c.label)));
    // Connections the model drew to ideas it never listed are guesses: drop them.
    const pairs = new Set<string>();
    const links = m.links
      // A connection between two ideas the notes name but never within a sentence of each other isn't in the notes.
      .filter((l) => {
        const ok = grounded(l.from, l.to);
        if (!ok) changed = true;
        return ok;
      })
      .map((l) => ({ ...l, from: unheading(l.from), to: unheading(l.to) }))
      .filter((l) => names.has(key(l.from)) && names.has(key(l.to)) && key(l.from) !== key(l.to))
      // "Photosynthesis causes Chlorophyll" and "Chlorophyll produces Photosynthesis": keep the first only.
      .filter((l) => {
        const k = [key(l.from), key(l.to)].sort().join("|");
        if (pairs.has(k)) return false;
        pairs.add(k);
        return true;
      });
    if (links.length !== m.links.length) changed = true;
    return { ...m, concepts, links };
  });
  const where = new Map<string, number>(); // concept key -> map index
  maps.forEach((m, i) => m.concepts.forEach((c) => where.has(key(c.label)) || where.set(key(c.label), i)));
  const defined = ruleConcepts.filter((c) => c.defined);
  const missingDefined = defined.filter((c) => !where.has(key(c.label)));
  const thin = (m: (typeof maps)[number]) => m.links.length < Math.max(1, Math.floor(m.concepts.length / 2));
  // The ideas the notes connect (by rule); a model that names fewer than half of them missed the topic's core.
  const connected = [...new Set(ruleLinks.flatMap((l) => [l.from, l.to]))];
  const missingConnected = connected.filter((l) => !where.has(key(l)));
  const sparse = connected.length >= 4 && missingConnected.length > connected.length / 2;
  // A model that connects its ideas and names most of what the notes define and connect is left as it wrote it.
  if (!maps.some(thin) && !sparse && missingDefined.length <= defined.length * 0.4) return changed ? { ...out, maps } : out;

  // Defined terms the model skipped go into the map they connect to most (or the first thin one).
  for (const c of missingDefined) {
    const near = ruleLinks.filter((l) => l.from === c.label || l.to === c.label).map((l) => where.get(key(l.from === c.label ? l.to : l.from))).filter((x): x is number => x !== undefined);
    const target = near[0] ?? Math.max(0, maps.findIndex(thin));
    if (maps[target].concepts.length >= 15) continue;
    maps[target].concepts.push({ label: c.label, description: c.description, sourceQuote: c.sourceQuote });
    where.set(key(c.label), target);
  }
  // Ideas that stated connections need (the "World War I" every cause points to) come along too.
  // Twice, so a chain (glucose -> Calvin cycle -> ATP) comes in whole.
  for (const l of [...ruleLinks, ...ruleLinks]) {
    for (const [end, other] of [[l.from, l.to], [l.to, l.from]] as const) {
      const at = where.get(key(other));
      if (where.has(key(end)) || at === undefined || maps[at].concepts.length >= 15) continue;
      const c = ruleConcepts.find((x) => x.label === end);
      if (!c || !(c.defined || sparse || ruleLinks.filter((x) => x.from === end || x.to === end).length >= 2)) continue;
      maps[at].concepts.push({ label: c.label, description: c.description, sourceQuote: c.sourceQuote });
      where.set(key(end), at);
    }
  }
  // Stated connections between ideas in the same map.
  for (const l of ruleLinks) {
    const a = where.get(key(l.from)), b = where.get(key(l.to));
    if (a === undefined || a !== b || maps[a].links.length >= 24) continue;
    const m = maps[a];
    const from = m.concepts.find((c) => key(c.label) === key(l.from))!.label;
    const to = m.concepts.find((c) => key(c.label) === key(l.to))!.label;
    if (m.links.some((x) => (key(x.from) === key(from) && key(x.to) === key(to)) || (key(x.from) === key(to) && key(x.to) === key(from)))) continue;
    m.links.push({ from, to, type: l.type });
  }
  return { ...out, maps };
}

/** Concept maps read from the notes by rule alone, in the shape the "extract" task returns. */
export function extractFromNotes(notes: string, title?: string): ExtractShape {
  const read = readNotes(notes, title);
  return {
    title: title || read.title,
    subject: "General",
    maps: read.maps.map((m) => ({
      title: read.maps.length === 1 && title ? title : m.title,
      concepts: m.concepts.map(({ label, description, sourceQuote }) => ({ label, description, sourceQuote })),
      links: m.links.map(({ from, to, type }) => ({ from, to, type })),
    })),
  };
}
