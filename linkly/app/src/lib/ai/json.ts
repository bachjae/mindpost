// Helpers shared by every model provider: JSON schemas for prompts, pulling JSON out of
// free text, and nudging slightly-off model output (common with small models) into shape.
import { z } from "zod";
import { compile, compile2 } from "@/lib/visual/expr";
import { parseSmiles } from "@/lib/visual/smiles";
import { ELEMENTS, NAMES, punnett } from "@/lib/visual/chem";
import { CIRCUIT_PARTS, TASKS, type Task, type TaskOut } from "./schemas";

type Json = Record<string, unknown>;

/** JSON schema for a task's output, without keywords some providers reject. */
export function schemaFor(task: Task): Json {
  const raw = z.toJSONSchema(TASKS[task].out) as Json;
  const clean = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(clean);
    if (node && typeof node === "object") {
      const out: Json = {};
      for (const [k, v] of Object.entries(node)) {
        if (k === "$schema" || k === "additionalProperties") continue;
        out[k] = clean(v);
      }
      return out;
    }
    return node;
  };
  return clean(raw) as Json;
}

/** Find the first JSON object in model text (handles ```json fences, chatter around it, and common small-model slips). */
export function extractJson(text: string): unknown {
  // Exact first; then with the slips fixed; and only then treat it as cut off (that drops whatever follows).
  const loose = loosenJson(text);
  for (const [t, cutOff] of [[text, false], [loose, false], [loose, true]] as const) {
    try {
      return findJson(t, cutOff);
    } catch {
      /* next way */
    }
  }
  return findJson(text, false);
}

/**
 * Fix the slips small models make in JSON: a stray extra quote after a string ("What is it?"",),
 * trailing commas, and raw line breaks or tabs inside strings.
 */
export function loosenJson(text: string): string {
  let out = "";
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') {
        inStr = false;
        // A second quote right after a closing one, before , } or ], is a slip: no valid JSON has `""` straight after a string.
        if (text[i + 1] === '"' && /^"\s*[,}\]]/.test(text.slice(i + 1))) {
          out += ch;
          i++;
          continue;
        }
      } else if (ch === "\n") {
        out += "\\n";
        continue;
      } else if (ch === "\r") continue;
      else if (ch === "\t") {
        out += "\\t";
        continue;
      }
      out += ch;
      continue;
    }
    if (ch === '"') inStr = true;
    // Trailing comma before a closing bracket.
    if (ch === "," && /^\s*[}\]]/.test(text.slice(i + 1))) continue;
    out += ch;
  }
  return out;
}

function findJson(text: string, cutOff: boolean): unknown {
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch {
    /* fall through */
  }
  const fenced = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    try {
      return JSON.parse(fenced[1]);
    } catch {
      /* fall through */
    }
  }
  const start = t.indexOf("{");
  if (start < 0) throw new Error("No JSON object in model output");
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < t.length; i++) {
    const ch = t[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return JSON.parse(t.slice(start, i + 1));
  }
  // The model ran out of room mid-answer (common on small on-device models): keep what is complete.
  const repaired = cutOff ? closeTruncated(t.slice(start)) : undefined;
  if (repaired !== undefined) return repaired;
  throw new Error("Unfinished JSON object in model output");
}

/**
 * Close a JSON object that was cut off. Prefers dropping the last, unfinished element
 * (so a flashcard or item is never kept half-written); falls back to closing an open string.
 */
export function closeTruncated(text: string): unknown {
  const stack: string[] = [];
  const cuts: { at: number; closers: string }[] = [];
  let inStr = false;
  let esc = false;
  let strStart = 0;
  const closers = () => stack.map((c) => (c === "{" ? "}" : "]")).reverse().join("");
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') {
      inStr = true;
      strStart = i;
    } else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") {
      stack.pop();
      // Right after a finished element is a clean place to stop.
      if (stack.length) cuts.push({ at: i + 1, closers: closers() });
    } else if (ch === ",") cuts.push({ at: i, closers: closers() });
  }
  const parse = (c: string) => {
    try {
      return { ok: true as const, value: JSON.parse(c) as unknown };
    } catch {
      return { ok: false as const };
    }
  };
  // Close the open string (and drop a dangling key) where it stopped.
  let tail = text.replace(/\\$/, "");
  if (inStr) tail += '"';
  tail = tail.replace(/,\s*$/, "").replace(/,\s*"[^"]*"\s*:?\s*$/, "").replace(/:\s*$/, ': ""');
  const closed = parse(tail + closers());
  // It stopped inside a long text (study notes): keep the text rather than throw it all away.
  if (closed.ok && inStr && text.length - strStart > 300) return closed.value;
  for (let k = cuts.length - 1, n = 0; k >= 0 && n < 40; k--, n++) {
    const cut = parse(text.slice(0, cuts[k].at) + cuts[k].closers);
    if (cut.ok) return cut.value;
  }
  return closed.ok ? closed.value : undefined;
}

/** Other names small models use for a field. */
const ALIASES: Record<string, string[]> = {
  front: ["question", "q", "term", "prompt", "word"],
  back: ["answer", "a", "definition", "explanation", "meaning"],
  flashcards: ["cards", "flashcard", "flash_cards", "flashCards"],
  label: ["name", "title", "term", "text", "concept"],
  detail: ["description", "explanation", "details", "desc", "definition"],
  edges: ["arrows", "connections", "links", "relations"],
  from: ["source", "start", "cause"],
  to: ["target", "end", "effect"],
  items: ["nodes", "steps", "parts", "elements", "concepts"],
  curves: ["lines", "series"],
  shapes: ["elements", "objects"],
  notes: ["study_notes", "studyNotes", "content", "text"],
  options: ["choices", "answers", "alternatives"],
  answer: ["correct", "correct_index", "correctIndex", "answer_index", "correct_answer", "correctAnswer", "correct_option"],
  why: ["explanation", "reason", "rationale"],
  questions: ["quiz", "items", "mcqs"],
};

/** Words small models use instead of the exact option. */
const ENUM_SYNONYMS: Record<string, string> = {
  // diagram kinds
  steps: "process", sequence: "process", flow: "process", flowchart: "process", list: "process",
  loop: "cycle", circular: "cycle",
  cause_and_effect: "cause_effect", causeeffect: "cause_effect", causes: "cause_effect", cause: "cause_effect", effect: "cause_effect", arrows: "cause_effect", network: "cause_effect",
  tree: "hierarchy", parts: "hierarchy", types: "hierarchy", parts_and_types: "hierarchy", classification: "hierarchy",
  comparison: "compare", versus: "compare", vs: "compare", contrast: "compare", venn: "compare",
  time: "timeline", history: "timeline", chronology: "timeline",
  trends: "trend", grid: "trend", table: "trend",
  equation: "formula", equality: "balance", chemical_equation: "balance",
  chart: "graph", line_graph: "graph", plot: "graph", curve: "graph",
  // changes
  increase: "increases", increasing: "increases", rises: "increases", rise: "increases", up: "increases", higher: "increases", more: "increases",
  decrease: "decreases", decreasing: "decreases", falls: "decreases", fall: "decreases", down: "decreases", lower: "decreases", less: "decreases",
  same: "none", constant: "none", no_change: "none", unchanged: "none", stays_the_same: "none",
  // curve shapes
  linear: "rising", increasing_line: "rising", upward: "rising", positive: "rising", growth: "rising",
  downward: "falling", negative: "falling", declining: "falling",
  bell: "peak", bell_curve: "peak", hump: "peak", maximum: "peak", inverted_u: "peak",
  u_shape: "valley", u_shaped: "valley", minimum: "valley", dip: "valley",
  sigmoid: "s_curve", scurve: "s_curve", logistic: "s_curve",
  exponential_growth: "exponential", exponential_decay: "decay", decline: "decay",
  horizontal: "flat",
  // sides
  shared: "both", common: "both", middle: "both", center: "both", centre: "both", neither: "both", a: "left", b: "right", first: "left", second: "right",
};

/** Options to fall back on when the model wrote nothing usable (never invent a side or a direction). */
const NEUTRAL = ["none", "both", "auto", "paper", "process", "incorrect", "question"];

/** Match a model's word to one of the allowed options: exact, synonym, prefix, then a neutral default. */
function pickEnum(options: string[], raw: string, fallback?: unknown): string {
  const key = raw.trim().toLowerCase().replace(/[\s/&-]+/g, "_").replace(/[^a-z0-9_]/g, "");
  const exact = options.find((o) => o.toLowerCase() === key);
  if (exact) return exact;
  const syn = ENUM_SYNONYMS[key] ?? ENUM_SYNONYMS[key.replace(/_/g, "")];
  if (syn && options.includes(syn)) return syn;
  if (key.length >= 3) {
    const near = options.find((o) => o.startsWith(key) || key.startsWith(o));
    if (near) return near;
  }
  if (typeof fallback === "string" && options.includes(fallback)) return fallback;
  return options.find((o) => NEUTRAL.includes(o)) ?? options[0];
}

function typeOf(schema: Json): string | undefined {
  if (typeof schema.type === "string") return schema.type;
  return undefined;
}

function defaultFor(schema: Json): unknown {
  if (Array.isArray(schema.anyOf) && (schema.anyOf as Json[]).some((s) => s.type === "null")) return null;
  switch (typeOf(schema)) {
    case "string":
      return Array.isArray(schema.enum) ? schema.enum[0] : "";
    case "boolean":
      return false;
    case "number":
    case "integer":
      return typeof schema.minimum === "number" ? schema.minimum : 0;
    case "array":
      return [];
    case "object":
      return conform(schema, {});
    default:
      return null;
  }
}

/**
 * Bend model output toward the schema: fill missing fields, trim long arrays, clamp numbers,
 * fix enum casing, and turn "null"-ish strings into null. Anything it can't fix is left for zod.
 */
export function conform(schema: Json, value: unknown): unknown {
  if (Array.isArray(schema.anyOf)) {
    const options = schema.anyOf as Json[];
    if (value === null || value === undefined || value === "null" || value === "") {
      if (options.some((s) => s.type === "null")) return null;
    }
    const nonNull = options.find((s) => s.type !== "null");
    return nonNull ? conform(nonNull, value) : value;
  }
  const type = typeOf(schema);
  if (type === "object") {
    const props = (schema.properties ?? {}) as Record<string, Json>;
    let obj: Json;
    if (value && typeof value === "object" && !Array.isArray(value)) obj = { ...(value as Json) };
    else if (typeof value === "string" && value.trim()) {
      // A bare string where an object was asked for ("items": ["Sunlight", ...]): it is the first text field.
      const first = Object.entries(props).find(([, s]) => typeof s.type === "string" && s.type === "string" && !Array.isArray(s.enum));
      obj = first ? { [first[0]]: value } : {};
    } else obj = {};
    for (const [k, s] of Object.entries(props)) {
      if (!(k in obj) || obj[k] === null || obj[k] === undefined) {
        // Small models often rename fields ("question"/"answer" for "front"/"back", "cards" for "flashcards").
        const alias = (ALIASES[k] ?? []).find((a) => a in obj && obj[a] !== null && obj[a] !== undefined && !(a in props));
        if (alias) obj[k] = obj[alias];
      }
      obj[k] = k in obj && obj[k] !== undefined ? conform(s, obj[k]) : defaultFor(s);
    }
    return obj;
  }
  if (type === "array") {
    let arr = Array.isArray(value) ? value : value === undefined || value === null || value === "" ? [] : [value];
    if (typeof schema.maxItems === "number") arr = arr.slice(0, schema.maxItems);
    const items = schema.items as Json | undefined;
    return items ? arr.map((v) => conform(items, v)) : arr;
  }
  if (type === "string") {
    let s =
      value === undefined || value === null
        ? ""
        : typeof value === "string"
          ? value
          : Array.isArray(value)
            ? value.map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join("\n")
            : typeof value === "object"
              ? Object.values(value as Json).filter((v) => typeof v === "string").join(" ")
              : String(value);
    if (Array.isArray(schema.enum)) s = pickEnum(schema.enum as string[], s, schema.default);
    return s;
  }
  if (type === "boolean") {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") return value.trim().toLowerCase() === "true";
    return Boolean(value);
  }
  if (type === "number" || type === "integer") {
    let n = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(n)) n = typeof schema.minimum === "number" ? schema.minimum : 0;
    if (typeof schema.minimum === "number") n = Math.max(schema.minimum, n);
    if (typeof schema.maximum === "number") n = Math.min(schema.maximum, n);
    return type === "integer" ? Math.round(n) : n;
  }
  return value;
}

/** A multiple-choice question worth keeping: real choices, all different, and the right one among them. */
export function usableQuestion(q: { question: string; options: string[]; answer: number }): boolean {
  const opts = q.options.map((o) => o.trim().toLowerCase()).filter(Boolean);
  return !!q.question.trim() && opts.length >= 2 && opts.length === q.options.length && new Set(opts).size === opts.length && q.answer < opts.length && !/^(all|none) of the above/.test(opts[q.answer] ?? "");
}

const PLATE_IDS = ["body", "plant-cell", "animal-cell", "heart", "digestive", "lungs", "eye", "ear", "brain", "skin", "tooth", "bacterium", "mitochondrion", "neuron", "mitosis", "dna", "virus", "nephron", "meiosis", "phage", "villi", "optic-pathway", "translation", "muscle-fibre", "liver-lobule"];

/** Problems with a diagram's picture that the model can fix: formulas that don't parse, points off their curve or off the globe. */
export function visualIssues(v: TaskOut<"diagram">["visual"]): string[] {
  if (!v || v.type === "none") return [];
  const out: string[] = [];
  if (v.type === "plate" && !PLATE_IDS.includes(v.plate)) out.push(`visual.plate must be one of: ${PLATE_IDS.join(", ")} (or use another visual type)`);
  if (v.type === "plot") {
    const fns = v.fns.map((f) => ({ f, c: compile(f.expr) }));
    const bad = fns.filter((x) => !x.c).map((x) => `"${x.f.expr}"`);
    const field = v.formula.trim() ? compile2(v.formula.replace(/^\s*(dy\/dx|y'|y′)\s*=\s*/i, "")) : null;
    if (v.formula.trim() && !field) out.push(`visual.formula "${v.formula}" must be a slope in x and y, like "dy/dx = x - y"`);
    if (!v.fns.length && !field) out.push('visual type "plot" needs "fns": the functions of x to draw');
    if (bad.length) out.push(`these visual.fns are not maths the app can read: ${bad.join(", ")}. Write them like "x^2 - 3x", "sin(x)", "e^(-x)"`);
    for (const m of v.marks) {
      const near = fns.some(({ c }) => {
        if (!c) return false;
        const y = c(m.x);
        return Number.isFinite(y) && Math.abs(y - m.y) <= 0.05 * Math.max(1, Math.abs(y));
      });
      const onAxis = Math.abs(m.y) < 1e-9 || Math.abs(m.x) < 1e-9;
      if (!near && !onAxis) out.push(`visual mark "${m.label}" at (${m.x}, ${m.y}) is not on any of the functions: check its coordinates`);
    }
  }
  if (v.type === "map") {
    const off = v.marks.filter((m) => Math.abs(m.x) > 180 || Math.abs(m.y) > 90).map((m) => m.label);
    if (off.length) out.push(`map marks need x = longitude (-180 to 180) and y = latitude (-90 to 90): fix ${off.join(", ")}`);
    if (!v.marks.length && !v.areas.length) out.push('visual type "map" needs "marks" (places) or "areas" (countries to shade)');
  }
  if (v.type === "geometry") {
    const names = new Set(v.marks.map((m) => m.label.trim().toLowerCase()));
    const missing = new Set<string>();
    for (const l of v.lines) for (const t of l.through) if (!names.has(t.trim().toLowerCase())) missing.add(t);
    if (missing.size) out.push(`geometry lines use points that are not in visual.marks: ${[...missing].join(", ")}. Add them as marks or use the marks' exact labels`);
    if (!v.lines.length) out.push('visual type "geometry" needs "lines": the shapes to draw between the points');
  }
  const names = new Set(v.marks.map((m) => m.label.trim().toLowerCase()));
  const strays = (kinds?: string[]) => [...new Set(v.lines.filter((l) => !kinds || kinds.includes(l.kind)).flatMap((l) => l.through).filter((t) => !names.has(t.trim().toLowerCase())))];
  if (v.type === "chart") {
    if (v.marks.length < 2) out.push('visual type "chart" needs 2 or more "marks": one per bar, slice or data point, with its value in y');
    if (v.marks.some((m) => !Number.isFinite(m.y))) out.push("every chart mark needs a number in y");
    if (v.style === "pie" && v.marks.some((m) => m.y < 0)) out.push("pie chart values can't be negative");
  }
  if (v.type === "network") {
    if (v.marks.length < 2) out.push('visual type "network" needs 2 or more "marks": the nodes');
    const bad = strays();
    if (bad.length) out.push(`network links use nodes that are not in visual.marks: ${bad.slice(0, 6).join(", ")}. Use the marks' exact labels`);
  }
  if (v.type === "circuit") {
    const bad = strays();
    if (bad.length) out.push(`circuit parts connect points that are not in visual.marks: ${bad.slice(0, 6).join(", ")}`);
    if (!v.lines.some((l) => CIRCUIT_PARTS.includes(l.kind as (typeof CIRCUIT_PARTS)[number]) && l.kind !== "wire")) out.push('visual type "circuit" needs parts in "lines" (battery, resistor, bulb...), each through [point, point]');
  }
  if (v.type === "molecule") {
    const p = parseSmiles(v.formula);
    if (!p) out.push(`visual.formula "${v.formula}" is not SMILES the app can read: use the organic subset, e.g. "CCO" for ethanol, "c1ccccc1" for benzene`);
    else if (v.marks.some((m) => !Number.isInteger(m.x) || m.x < 1 || m.x > p.atoms.length)) out.push(`molecule marks need x = an atom's number in the SMILES, 1 to ${p.atoms.length}, counting atoms left to right`);
  }
  if (v.type === "atom") {
    const key = v.formula.trim().replace(/[^a-z]/gi, "").toLowerCase();
    if (!ELEMENTS.some((e) => e.toLowerCase() === key) && !NAMES.includes(key)) out.push(`visual.formula must be an element symbol or name up to xenon (Z ≤ 54), e.g. "Na" or "chlorine"`);
  }
  if (v.type === "punnett" && !punnett(v.formula.trim())) out.push('visual.formula must be a cross like "Aa x Aa" or "AaBb x aabb" (one or two genes, a letter per allele)');
  return out.slice(0, 4);
}

/** A card worth keeping: both sides written, and not a copied template ("What is X?", "How does X affect Y?"). */
export function usableCard(c: { front: string; back: string }): boolean {
  const front = c.front.trim();
  return !!front && !!c.back.trim() && !/^(what is x|why does x happen|how does x affect y)\??$/i.test(front) && !/^<.*>$/.test(front);
}

/**
 * Output that is valid JSON but doesn't do its job (a cause-and-effect diagram with no arrows,
 * three flashcards when twelve were asked for). Each issue is a short instruction the model can act on.
 */
export function qualityIssues<T extends Task>(task: T, out: TaskOut<T>, input?: unknown): string[] {
  const issues: string[] = [];
  if (task === "diagram") {
    const d = out as TaskOut<"diagram">;
    const labels = new Set(d.items.map((i) => i.label.trim().toLowerCase()).filter(Boolean));
    if (labels.size < 2) issues.push("give at least 3 items, each with a label and a detail sentence");
    const known = (l: string) => labels.has(l.trim().toLowerCase());
    if (d.kind === "cause_effect" && !d.edges.some((e) => known(e.from) && known(e.to)))
      issues.push('kind "cause_effect" needs "edges": one per connection, from/to written exactly as item labels');
    if (d.kind === "hierarchy" && !d.items.some((i) => i.parent.trim() && known(i.parent) && i.parent.trim().toLowerCase() !== i.label.trim().toLowerCase()))
      issues.push('kind "hierarchy" needs "parent" on every item except the top one, set to another item\'s label');
    if (d.kind === "compare" && (!d.sides.left.trim() || !d.sides.right.trim())) issues.push('kind "compare" needs sides.left and sides.right');
    if (d.kind === "trend" && !d.trends.length) issues.push('kind "trend" needs "trends"');
    if (d.kind === "graph" && !d.curves.length) issues.push('kind "graph" needs "curves"');
    if (d.kind === "formula" && !d.relation.trim()) issues.push('kind "formula" needs "relation" (the equation)');
    if (d.kind === "timeline" && !d.items.some((i) => i.when.trim())) issues.push('kind "timeline" needs "when" on each item');
    if (d.kind === "balance" && !(d.items.some((i) => i.side === "left") && d.items.some((i) => i.side === "right")))
      issues.push('kind "balance" needs items on side "left" and on side "right"');
    issues.push(...visualIssues(d.visual));
  }
  if (task === "extract") {
    // Connections are what the student studies (quiz questions, arrows): maps without any can't be learned from.
    const maps = (out as TaskOut<"extract">).maps;
    const ideas = maps.reduce((n, m) => n + m.concepts.length, 0);
    if (ideas >= 3 && !maps.some((m) => m.links.length)) issues.push('every map needs "links": the connections between its concepts (from, to, type), as the notes state them');
  }
  if (task === "flashcards") {
    const want = Math.min(8, (input as { count?: number } | undefined)?.count ?? 8);
    const fronts = new Set((out as TaskOut<"flashcards">).flashcards.filter(usableCard).map((c) => c.front.trim().toLowerCase()));
    if (fronts.size < Math.min(want, 4)) issues.push(`write ${want} or more cards, each with a different "front" question and a "back" answer`);
  }
  if (task === "quiz") {
    const want = Math.min(4, (input as { count?: number } | undefined)?.count ?? 4);
    const good = (out as TaskOut<"quiz">).questions.filter((q) => usableQuestion(q) && q.options.length === 4);
    if (good.length < want) issues.push(`write ${want} or more questions, each with exactly 4 different "options" and "answer" = the position (0-3) of the right option`);
  }
  if (task === "generate") {
    const notes = (out as TaskOut<"generate">).notes;
    if (notes.trim().split(/\s+/).length < 200) issues.push('"notes" is far too short: write 400-800 words with "## " headings and "- " bullets');
  }
  if (task === "sketch") {
    const drawn = (out as TaskOut<"sketch">).shapes.filter((x) => x.kind !== "label" && x.kind !== "line");
    if (drawn.length < 3) issues.push("draw at least 4 shapes: the real things and arrows between them");
  }
  return issues;
}

/**
 * Parse + repair + validate a model's raw text for a task. Throws a readable error if it can't.
 * strict: also reject output that is well-formed but doesn't do its job (see qualityIssues), so the caller can ask again.
 */
/** Shape fixes for one task that a generic repair can't know about. */
const PREPARE: Partial<Record<Task, (v: Json) => Json>> = {
  // One broken question shouldn't lose the rest: questions without real choices are dropped.
  quiz: (v) => {
    type Q = { question: string; options: string[]; answer: number; why: string };
    const questions = (v.questions as Q[])
      .map((q) => ({ ...q, options: q.options.map((o) => o.trim()).filter(Boolean) }))
      .filter((q) => q.question.trim() && q.options.length >= 2 && q.answer < q.options.length);
    return { ...v, questions };
  },
  // Small models often give each idea its own "map". Those can't be studied (a map needs two ideas to connect):
  // short notes become one map, and longer ones fold each lone idea into the map before it.
  extract: (v) => {
    type M = { title: string; concepts: unknown[]; links: unknown[] };
    const maps = (v.maps as M[]).filter((m) => m.concepts.length);
    const total = maps.reduce((n, m) => n + m.concepts.length, 0);
    if (maps.length > 1 && total <= 12 && maps.some((m) => m.concepts.length < 2)) {
      const title = String(v.title || maps[0].title);
      return { ...v, maps: [{ title, concepts: maps.flatMap((m) => m.concepts), links: maps.flatMap((m) => m.links).slice(0, 24) }] };
    }
    const out: M[] = [];
    for (const m of maps) {
      const prev = out[out.length - 1];
      if (m.concepts.length < 2 && prev && prev.concepts.length < 15) {
        prev.concepts = [...prev.concepts, ...m.concepts].slice(0, 15);
        prev.links = [...prev.links, ...m.links].slice(0, 24);
      } else out.push({ ...m });
    }
    // A lone idea at the very start joins the map after it.
    if (out.length > 1 && out[0].concepts.length < 2) {
      const [first, next] = out;
      out.splice(0, 2, { ...next, concepts: [...first.concepts, ...next.concepts].slice(0, 15), links: [...first.links, ...next.links].slice(0, 24) });
    }
    return { ...v, maps: out.slice(0, 8) };
  },
};

const ANSWER_KEYS = ["answer", ...ALIASES.answer];

/** Fixes that need the model's own words, before they are bent to the schema. */
const RAW: Partial<Record<Task, (v: unknown) => unknown>> = {
  // The right answer given as a letter ("B") or as the option's text instead of its position.
  quiz: (v) => {
    const root = (Array.isArray(v) ? { questions: v } : v) as Json;
    const list = root && typeof root === "object" ? (root.questions ?? root.quiz ?? root.items ?? root.mcqs) : undefined;
    if (!Array.isArray(list)) return root;
    const letterless = (o: unknown) => String(o).replace(/^\s*\(?[A-Da-d1-4][).:]\s+/, "").trim();
    for (const q of list as Json[]) {
      if (!q || typeof q !== "object") continue;
      const optKey = ["options", ...ALIASES.options].find((k) => Array.isArray(q[k]));
      const key = ANSWER_KEYS.find((k) => q[k] !== undefined && q[k] !== null);
      if (!optKey || !key) continue;
      // "A) Chlorophyll" style options lose their letter.
      const options = (q[optKey] as unknown[]).map(letterless);
      q[optKey] = options;
      const a = q[key];
      if (typeof a !== "string") continue;
      const t = a.trim();
      const byText = options.findIndex((o) => o.toLowerCase() === letterless(t).toLowerCase());
      const letter = t.match(/^\(?([A-Da-d])\)?[).:]?(\s|$)/);
      q[key] = byText >= 0 ? byText : letter ? letter[1].toUpperCase().charCodeAt(0) - 65 : /^\d+$/.test(t) ? Number(t) : 0;
    }
    return root;
  },
};

export function parseTaskOutput<T extends Task>(task: T, text: string, opts: { strict?: boolean; input?: unknown } = {}): TaskOut<T> {
  const raw = extractJson(text);
  const conformed = conform(schemaFor(task), RAW[task]?.(raw) ?? raw) as Json;
  const value = PREPARE[task]?.(conformed) ?? conformed;
  const res = TASKS[task].out.safeParse(value);
  if (!res.success) {
    const issues = res.error.issues.slice(0, 4).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`Output didn't match the schema: ${issues.join("; ")}`);
  }
  const out = res.data as TaskOut<T>;
  if (opts.strict) {
    const weak = qualityIssues(task, out, opts.input);
    if (weak.length) throw new QualityError(weak, out);
  }
  return out;
}

/** Well-formed output that falls short; keeps the output so the last attempt can still use it. */
export class QualityError extends Error {
  constructor(
    public issues: string[],
    public output: unknown,
  ) {
    super(`The answer is incomplete: ${issues.join("; ")}`);
  }
}

/**
 * Ask a model for a task's JSON, and ask again (saying exactly what was wrong) when the answer is broken
 * or incomplete. Errors thrown by `ask` itself (the model can't be reached) are not retried.
 * If every answer is incomplete, the most complete one is returned: the app can still use part of it.
 */
export async function askWithRetries<T extends Task>(
  task: T,
  input: unknown,
  ask: (retry: { text: string; problem: string } | null, attempt: number) => Promise<string>,
  attempts = 2,
): Promise<TaskOut<T>> {
  let retry: { text: string; problem: string } | null = null;
  let partial: TaskOut<T> | undefined;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    const text = await ask(retry, i);
    try {
      return parseTaskOutput(task, text, { strict: true, input });
    } catch (e) {
      lastErr = e;
      if (e instanceof QualityError) {
        partial ??= e.output as TaskOut<T>;
        retry = { text, problem: `Your answer was incomplete: ${e.issues.join("; ")}. Reply again with the complete JSON object only.` };
      } else {
        retry = { text, problem: `That JSON was invalid (${(e as Error).message}). Reply again with the corrected JSON object only.` };
      }
    }
  }
  if (partial) return partial;
  throw lastErr;
}
