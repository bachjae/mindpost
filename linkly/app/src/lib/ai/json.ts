// Helpers shared by every model provider: JSON schemas for prompts, pulling JSON out of
// free text, and nudging slightly-off model output (common with small models) into shape.
import { z } from "zod";
import { TASKS, type Task, type TaskOut } from "./schemas";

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

/** Find the first JSON object in model text (handles ```json fences and chatter around it). */
export function extractJson(text: string): unknown {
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
  const repaired = closeTruncated(t.slice(start));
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
    if (d.kind === "hierarchy" && !d.items.some((i) => i.parent.trim() && known(i.parent)))
      issues.push('kind "hierarchy" needs "parent" on every item except the top one, set to another item\'s label');
    if (d.kind === "compare" && (!d.sides.left.trim() || !d.sides.right.trim())) issues.push('kind "compare" needs sides.left and sides.right');
    if (d.kind === "trend" && !d.trends.length) issues.push('kind "trend" needs "trends"');
    if (d.kind === "graph" && !d.curves.length) issues.push('kind "graph" needs "curves"');
    if (d.kind === "formula" && !d.relation.trim()) issues.push('kind "formula" needs "relation" (the equation)');
    if (d.kind === "timeline" && !d.items.some((i) => i.when.trim())) issues.push('kind "timeline" needs "when" on each item');
    if (d.kind === "balance" && !(d.items.some((i) => i.side === "left") && d.items.some((i) => i.side === "right")))
      issues.push('kind "balance" needs items on side "left" and on side "right"');
  }
  if (task === "flashcards") {
    const want = Math.min(8, (input as { count?: number } | undefined)?.count ?? 8);
    const fronts = new Set((out as TaskOut<"flashcards">).flashcards.filter((c) => c.front.trim() && c.back.trim()).map((c) => c.front.trim().toLowerCase()));
    if (fronts.size < Math.min(want, 4)) issues.push(`write ${want} or more cards, each with a different "front" question and a "back" answer`);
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
export function parseTaskOutput<T extends Task>(task: T, text: string, opts: { strict?: boolean; input?: unknown } = {}): TaskOut<T> {
  const value = conform(schemaFor(task), extractJson(text));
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
