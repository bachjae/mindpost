import JSZip from "jszip";
import type { SqlJsStatic } from "sql.js";
import type { Flashcard } from "@/lib/notebook";

const MAX_CARDS = 500;
const NEWER_FORMAT_ERROR =
  'This deck uses a newer Anki format. In Anki choose File > Export, tick "Support older Anki versions", or export as Notes in Plain Text (.txt).';

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

function stripHtml(s: string): string {
  const noTags = s
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(div|p|li)>/gi, " ")
    .replace(/<[^>]*>/g, "");
  return decodeEntities(noTags).replace(/\s+/g, " ").trim();
}

const CLOZE_RE = /\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g;

/** Build a card from raw fields (HTML allowed). */
function fieldsToCard(fields: string[]): Flashcard | null {
  const f1raw = fields[0] ?? "";
  if (/\{\{c\d+::/.test(f1raw)) {
    const term = stripHtml(f1raw.replace(CLOZE_RE, "___"));
    const definition = stripHtml(f1raw.replace(CLOZE_RE, "$1"));
    return term && definition ? { term, definition } : null;
  }
  const term = stripHtml(f1raw);
  const definition = stripHtml(fields[1] ?? "");
  return term && definition ? { term, definition } : null;
}

function separatorFrom(name: string): string {
  switch (name.trim().toLowerCase()) {
    case "tab":
      return "\t";
    case "comma":
      return ",";
    case "semicolon":
      return ";";
    case "pipe":
      return "|";
    case "space":
      return " ";
    default:
      return name.length ? name : "\t";
  }
}

export function parseAnkiTxt(text: string): Flashcard[] {
  const lines = (text ?? "").replace(/^﻿/, "").split(/\r\n?|\n/);
  let sep = "\t";
  const cards: Flashcard[] = [];
  for (const line of lines) {
    if (line.startsWith("#")) {
      const m = /^#separator:(.*)$/i.exec(line);
      if (m) sep = separatorFrom(m[1]);
      continue;
    }
    if (!line.trim()) continue;
    const card = fieldsToCard(line.split(sep));
    if (card) cards.push(card);
    if (cards.length >= MAX_CARDS) break;
  }
  return cards;
}

export async function parseApkg(
  data: ArrayBuffer,
  opts?: { wasmUrl?: string; sqlJs?: () => Promise<SqlJsStatic> },
): Promise<{ title: string; cards: Flashcard[] }> {
  const zip = await JSZip.loadAsync(data);
  const file = zip.file("collection.anki21") ?? zip.file("collection.anki2");
  if (!file) {
    if (zip.file("collection.anki21b")) throw new Error(NEWER_FORMAT_ERROR);
    throw new Error("This file doesn't look like an Anki deck (.apkg).");
  }
  const bytes = await file.async("uint8array");

  let SQL: SqlJsStatic;
  if (opts?.sqlJs) {
    SQL = await opts.sqlJs();
  } else {
    const mod = await import("sql.js");
    const initSqlJs = (mod.default ?? mod) as unknown as typeof import("sql.js").default;
    SQL = await initSqlJs({ locateFile: () => opts?.wasmUrl ?? "/sql-wasm.wasm" });
  }

  const db = new SQL.Database(bytes);
  try {
    const cards: Flashcard[] = [];
    const res = db.exec("select flds from notes");
    const rows = res[0]?.values ?? [];
    for (const row of rows) {
      const flds = String(row[0] ?? "");
      if (/please update to the latest anki/i.test(flds)) throw new Error(NEWER_FORMAT_ERROR);
      const card = fieldsToCard(flds.split("\x1f"));
      if (card) cards.push(card);
      if (cards.length >= MAX_CARDS) break;
    }

    let title = "Anki deck";
    try {
      const d = db.exec("select decks from col");
      const raw = d[0]?.values?.[0]?.[0];
      if (typeof raw === "string" && raw) {
        const decks = JSON.parse(raw) as Record<string, { name?: string }>;
        const name = Object.values(decks)
          .map((x) => x?.name)
          .find((n): n is string => !!n && n !== "Default");
        if (name) title = name;
      }
    } catch {
      /* keep default title */
    }
    return { title, cards };
  } finally {
    db.close();
  }
}
