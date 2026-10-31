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
  throw new Error("Unfinished JSON object in model output");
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
    const obj: Json = value && typeof value === "object" && !Array.isArray(value) ? { ...(value as Json) } : {};
    const props = (schema.properties ?? {}) as Record<string, Json>;
    for (const [k, s] of Object.entries(props)) {
      obj[k] = k in obj ? conform(s, obj[k]) : defaultFor(s);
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
    let s = value === undefined || value === null ? "" : typeof value === "string" ? value : String(value);
    if (Array.isArray(schema.enum)) {
      const options = schema.enum as string[];
      const hit = options.find((o) => o.toLowerCase() === s.trim().toLowerCase().replace(/[\s-]+/g, "_"));
      if (hit) s = hit;
    }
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

/** Parse + repair + validate a model's raw text for a task. Throws a readable error if it can't. */
export function parseTaskOutput<T extends Task>(task: T, text: string): TaskOut<T> {
  const value = conform(schemaFor(task), extractJson(text));
  const res = TASKS[task].out.safeParse(value);
  if (!res.success) {
    const issues = res.error.issues.slice(0, 4).map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    throw new Error(`Output didn't match the schema: ${issues.join("; ")}`);
  }
  return res.data as TaskOut<T>;
}
