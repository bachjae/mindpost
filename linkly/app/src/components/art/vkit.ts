// Shared helpers for the pictures the app draws itself (visuals.tsx and the science/chart engines).
import type { Plate, PlateEntry } from "./plates";

export type Idea = { label: string; detail: string };
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
export const NONE = /$^/;

export function entry(id: string, label: string, detail: string, x: number, y: number, ideas: Idea[], bare = false, tone?: number, inside?: boolean): PlateEntry {
  const item = ideas.findIndex((i) => norm(i.label) === norm(label));
  return { part: { id, name: label, about: detail, match: NONE, x, y, bare, tone, inside }, label, detail: detail || (item >= 0 ? ideas[item].detail : ""), item };
}

export function plateOf(id: string, title: string, box: Plate["box"], credit: string, art: Plate["art"]): Plate {
  return { id, title, topic: NONE, src: "", box, credit, parts: [], art, inline: true };
}

/** Round tick steps (1, 2, 5 × 10ⁿ) for an axis. */
export function ticks(lo: number, hi: number, want: number): number[] {
  const span = hi - lo;
  if (!(span > 0)) return [];
  const raw = span / want;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw) ?? 10 * p;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.abs(v) < step * 1e-9 ? 0 : +v.toFixed(10));
  return out;
}
export const fmt = (v: number) => {
  const pi = v / Math.PI;
  if (Math.abs(v) > 1e-9 && Math.abs(pi * 2 - Math.round(pi * 2)) < 1e-9 && Math.abs(pi) <= 8) {
    const h = Math.round(pi * 2);
    return h % 2 === 0 ? `${h / 2 === 1 ? "" : h / 2 === -1 ? "−" : (h / 2).toString().replace("-", "−")}π` : `${h < 0 ? "−" : ""}${Math.abs(h) === 1 ? "" : Math.abs(h)}π/2`;
  }
  return (Math.abs(v) >= 1000 || (Math.abs(v) < 0.01 && v !== 0) ? v.toPrecision(2) : (+v.toFixed(3)).toString()).replace("-", "−");
};

export const INK = ["visual-c0", "visual-c1", "visual-c2", "visual-c3"];

