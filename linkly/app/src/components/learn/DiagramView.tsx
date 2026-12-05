"use client";
// Draws a topic as a picture a student can use.
// Two views: an illustration of the real thing with its parts named (when the app has one, or the AI drew one),
// and a diagram built from a template where every idea is a small drawing. Layout is computed here, never by the AI,
// so nothing overlaps on any screen. Three ways to use it: tap to explore, play it step by step, or test yourself.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pause, Play, RefreshCw, X } from "lucide-react";
import { Sparkles } from "@/components/Icon3D";
import { Glyph } from "@/components/art/glyphs";
import { PictureFrame, Spots } from "@/components/art/SceneView";
import { fitScene } from "@/components/art/scenes";
import { PlateView } from "@/components/art/PlateView";
import { fitVisual, useWorld } from "@/components/art/visuals";
import { fitPlate } from "@/components/art/plates";
import { SketchView, sketchEntries } from "@/components/art/SketchView";
import { glyphFor, tintFor } from "@/lib/art/match";
import { KIND_LABEL } from "@/lib/diagram";
import { definitionLine, type Diagram, type Sketch } from "@/lib/types";
import { cn } from "@/lib/util";
export { KIND_LABEL };

type Item = Diagram["items"][number];

interface Entry {
  label: string;
  detail: string;
  icon?: string;
  /** Formula: the symbol to draw instead of a picture. */
  symbol?: string;
  /** A part of an illustration that the student's notes don't mention. */
  extra?: boolean;
  /** Already written on the drawing itself (a graph node's name inside it): no need to list it under a small picture. */
  shown?: boolean;
  /** In the drawing's side key: on phones it has no number tag, so it is listed with its colour instead. */
  side?: boolean;
  /** Its colour in the drawing (1-6). */
  tone?: number;
}

interface Edge {
  from: number;
  to: number;
  label: string;
  why: string;
}

interface Quiz {
  order: number[];
  at: number;
  found: Set<number>;
  wrong: number | null;
  misses: number;
}

interface Ctx {
  entries: Entry[];
  selected: number | null;
  select: (i: number) => void;
  quiz: Quiz | null;
  narrow: boolean;
  /** Height there is for the drawing, in pixels (Infinity when it doesn't matter). */
  room: number;
  /** The two ideas being talked about right now. */
  lit: number[];
}

const key = (label: string) => label.trim().toLowerCase().replace(/\s+/g, " ");

const DCtx = createContext<Ctx>({ entries: [], selected: null, select: () => {}, quiz: null, narrow: true, room: Infinity, lit: [] });

const TONES = 6;
const tone = (i: number) => `tone-${((i % TONES) + TONES) % TONES}`;
// Every arrow is the same quiet ink line (React Flow / tldraw style): the ideas carry the colour, not the wiring.
const line = (i: number) => (Number.isFinite(i) ? "var(--wire)" : "var(--wire)");

/** "Equity: the owner's claim" -> "The owner's claim" (the name is already shown in bold). */
function stripLabel(label: string, detail: string): string {
  const d = (detail ?? "").trim();
  const out = d.toLowerCase().startsWith(`${label.toLowerCase()}:`) ? d.slice(label.length + 1).trim() : d;
  return out.toLowerCase() === label.toLowerCase() ? "" : out.charAt(0).toUpperCase() + out.slice(1);
}

/** The drawing for one idea. */
export function EntryArt({ entry, size, className }: { entry: Pick<Entry, "label" | "detail" | "icon" | "symbol">; size?: number; className?: string }) {
  const name = entry.symbol ? `chem:${entry.symbol.slice(0, 5)}` : glyphFor(entry.label, entry.detail, entry.icon);
  return <Glyph name={name || "?"} label={entry.label} tint={tintFor(entry.label)} size={size} className={className} />;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size.w, size.h] as const;
}

/** The window's height: how tall a drawing may get follows from it. */
function useWindowHeight() {
  const [h, setH] = useState(0);
  useLayoutEffect(() => {
    const read = () => setH(window.innerHeight);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return h;
}

// ---------- tiles ----------

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function sizes(narrow: boolean, tight = false) {
  if (tight) return { tw: 72, th: 82, art: 34 };
  return narrow ? { tw: 92, th: 102, art: 46 } : { tw: 118, th: 122, art: 58 };
}

function labelSize(label: string, tw: number): number {
  const longest = Math.max(...label.split(/[\s-]+/).map((w) => w.length), 1);
  // The longest word fits on one line, and the whole label fits in three lines.
  const word = (tw - 16) / (longest * 0.62);
  const whole = ((tw - 12) * 3) / (label.length * 0.6);
  return Math.max(9, Math.min(tw >= 110 ? 13 : 12, Math.floor(Math.min(word, whole) * 2) / 2));
}

/** One idea as a picture with its name. In a quiz it stays blank until found. */
function Tile({ i, box, badge, art, row = false }: { i: number; box: Box; badge?: ReactNode; art: number; row?: boolean }) {
  const { entries, selected, select, quiz, lit } = useContext(DCtx);
  // One type size for every tile in a figure; only a name that can't fit at it goes smaller.
  const shared = useMemo(() => Math.max(11, Math.min(...entries.map((x) => labelSize(x.label, box.w)))), [entries, box.w]);
  const e = entries[i];
  if (!e) return null;
  const hidden = !!quiz && !quiz.found.has(i);
  const found = !!quiz && quiz.found.has(i);
  const wrong = quiz?.wrong === i;
  return (
    <button
      type="button"
      data-node={hidden ? undefined : e.label}
      data-tile={i}
      aria-label={hidden ? `Unnamed idea ${i + 1}` : e.label}
      aria-pressed={selected === i}
      onClick={() => select(i)}
      style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
      className={cn(
        "diagram-node node-card absolute flex items-center rounded-[0.875rem] transition-[transform,box-shadow,background-color] duration-150",
        row ? "flex-row justify-start gap-2.5 pl-2.5 pr-3 text-left" : "flex-col justify-center gap-1 px-2 pb-1 text-center",
        hidden && "is-hidden text-muted",
        !quiz && "hover:-translate-y-px",
        selected === i && !quiz && "is-picked z-10",
        lit.includes(i) && !quiz && "is-lit z-10",
        found && "is-found",
        wrong && "art-shake is-wrong",
      )}
    >
      {badge !== undefined && (
        <span className="node-badge absolute -left-2 -top-2 flex size-[1.375rem] items-center justify-center rounded-[0.4375rem] text-[0.6875rem] font-semibold tabular-nums">
          {badge}
        </span>
      )}
      {found && (
        <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-[var(--duo-text)] text-white">
          <Check className="size-3" strokeWidth={3.5} aria-hidden />
        </span>
      )}
      {hidden ? (
        <span className="serif text-[1.75rem] leading-none text-muted" aria-hidden>
          ?
        </span>
      ) : (
        <>
          <EntryArt entry={e} size={row ? 32 : art} className="shrink-0" />
          {row ? (
            <span className="ui line-clamp-2 min-w-0 text-[0.84375rem] font-medium leading-[1.2] tracking-[-0.01em] text-text [overflow-wrap:break-word]" title={e.label}>
              {e.label}
            </span>
          ) : (
            <span className="ui line-clamp-3 w-full font-medium leading-[1.15] tracking-[-0.01em] text-text [overflow-wrap:break-word]" title={e.label} style={{ fontSize: Math.min(shared, labelSize(e.label, box.w)) }}>
              {e.label}
            </span>
          )}
        </>
      )}
    </button>
  );
}

/** An idea as a small chip (picture + name on one line): used inside compare circles and lists. */
function ChipNode({ i, className }: { i: number; className?: string }) {
  const { entries, selected, select, quiz, lit } = useContext(DCtx);
  const e = entries[i];
  const hidden = !!quiz && !quiz.found.has(i);
  const wrong = quiz?.wrong === i;
  return (
    <button
      type="button"
      data-node={hidden ? undefined : e.label}
      aria-label={hidden ? `Unnamed idea ${i + 1}` : e.label}
      aria-pressed={selected === i}
      onClick={() => select(i)}
      className={cn(
        "diagram-node node-card ui flex min-h-11 w-full items-center gap-2 rounded-[0.75rem] px-2.5 py-1.5 text-left text-[0.8125rem] font-medium leading-tight transition-all",
        hidden && "is-hidden text-muted",
        selected === i && !quiz && "is-picked",
        lit.includes(i) && !quiz && "is-lit",
        quiz?.found.has(i) && "is-found",
        wrong && "art-shake is-wrong",
        className,
      )}
    >
      {hidden ? (
        <span className="w-full text-center text-lg" aria-hidden>
          ?
        </span>
      ) : (
        <>
          <EntryArt entry={e} size={30} className="shrink-0" />
          <span className="min-w-0 break-words">{e.label}</span>
        </>
      )}
    </button>
  );
}

// ---------- arrows ----------

type P = [number, number];

interface Wire {
  key: string;
  p: [P, P, P, P];
  color: string;
  label?: string;
  edge?: number;
}

const bez = (p: [P, P, P, P], t: number): P => {
  const u = 1 - t;
  return [u ** 3 * p[0][0] + 3 * u * u * t * p[1][0] + 3 * u * t * t * p[2][0] + t ** 3 * p[3][0], u ** 3 * p[0][1] + 3 * u * u * t * p[1][1] + 3 * u * t * t * p[2][1] + t ** 3 * p[3][1]];
};

/** Curved arrows with drawn heads, plus their labels placed where nothing else is. */
function Wires({ wires, boxes, w, h, pickedEdge, onEdge }: { wires: Wire[]; boxes: Box[]; w: number; h: number; pickedEdge?: number | null; onEdge?: (edge: number) => void }) {
  const labels = useMemo(() => {
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const hits = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
    return wires.map((wire) => {
      if (!wire.label) return null;
      const size = { w: wire.label.length * 6.1 + 14, h: 20 };
      let best: P | null = null;
      for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82]) {
        const [x, y] = bez(wire.p, t);
        const me = { x, y, ...size };
        const clash = placed.some((o) => hits(me, o)) || boxes.some((b) => hits(me, { x: b.x + b.w / 2, y: b.y + b.h / 2, w: b.w + 6, h: b.h + 6 }));
        if (!clash) {
          best = [x, y];
          break;
        }
      }
      // No clear spot: leave the label off. The written connections below always say it.
      if (best) placed.push({ x: best[0], y: best[1], ...size });
      return best;
    });
  }, [wires, boxes]);
  return (
    <>
      <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width={w} height={h} aria-hidden>
        {wires.map((wire) => {
          const [a, c1, c2, b] = wire.p;
          const ang = (Math.atan2(b[1] - c2[1], b[0] - c2[0]) * 180) / Math.PI;
          const on = wire.edge !== undefined && pickedEdge === wire.edge;
          return (
            <g key={wire.key} fill="none" strokeLinecap="round">
              <path d={`M${a[0]},${a[1]} C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${b[0]},${b[1]}`} stroke={on ? "var(--ink)" : wire.color} strokeWidth={on ? 2.25 : 1.5} />
              <path d="M-6.5,-4.25 L2.5,0 L-6.5,4.25 z" transform={`translate(${b[0]} ${b[1]}) rotate(${ang})`} fill={on ? "var(--ink)" : "var(--wire-head)"} stroke={on ? "var(--ink)" : "var(--wire-head)"} strokeWidth="1" strokeLinejoin="round" />
            </g>
          );
        })}
      </svg>
      {wires.map((wire, k) => {
        const at = labels[k];
        if (!at || !wire.label) return null;
        const on = wire.edge !== undefined && pickedEdge === wire.edge;
        const cls = cn("wire-label ui absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-1.5 py-px text-[0.75rem] font-medium leading-tight", on ? "bg-primary text-on-primary" : "text-text-2");
        return wire.edge !== undefined && onEdge ? (
          <button key={`l${wire.key}`} type="button" onClick={() => onEdge(wire.edge!)} aria-pressed={on} className={cn(cls, !on && "hover:text-text")} style={{ left: at[0], top: at[1] }}>
            {wire.label}
          </button>
        ) : (
          <span key={`l${wire.key}`} aria-hidden className={cls} style={{ left: at[0], top: at[1] }}>
            {wire.label}
          </span>
        );
      })}
    </>
  );
}

function Stage({ w, h, children, className }: { w: number; h: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn("relative mx-auto", className)} style={{ width: w, height: h }}>
      {children}
    </div>
  );
}

// ---------- cause and effect: layers of tiles joined by labelled arrows ----------

function layers(n: number, edges: Edge[]): number[][] {
  const incoming = Array.from({ length: n }, () => 0);
  for (const e of edges) incoming[e.to]++;
  const level = new Map<number, number>();
  const queue = incoming.map((c, i) => (c ? -1 : i)).filter((i) => i >= 0);
  if (!queue.length && n) queue.push(0);
  for (const i of queue) level.set(i, 0);
  // Longest-path layering, capped so loops can't run forever.
  for (let guard = 0; guard < n * n && queue.length; guard++) {
    const cur = queue.shift()!;
    for (const e of edges.filter((x) => x.from === cur)) {
      const next = (level.get(cur) ?? 0) + 1;
      if (next > (level.get(e.to) ?? -1) && next < n) {
        level.set(e.to, next);
        queue.push(e.to);
      }
    }
  }
  for (let i = 0; i < n; i++) if (!level.has(i)) level.set(i, 0);
  // A starting idea sits right before what it points at, so its arrow stays short.
  for (let i = 0; i < n; i++) {
    if (incoming[i]) continue;
    const targets = edges.filter((e) => e.from === i && e.to !== i).map((e) => level.get(e.to) ?? 0);
    if (targets.length) level.set(i, Math.max(0, Math.min(...targets) - 1));
  }
  const out: number[][] = [];
  for (let i = 0; i < n; i++) (out[level.get(i)!] ??= []).push(i);
  const rows = out.filter(Boolean);
  // Order each layer by where its ideas' causes sit in the layer above, so arrows don't cross.
  // The first layer follows what it points at.
  const pos = new Map<number, number>();
  const place = (row: number[]) => row.forEach((i, k) => pos.set(i, k - (row.length - 1) / 2));
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  rows.forEach((row, r) => {
    if (r > 0) {
      const at = new Map(row.map((i, k) => [i, mean(edges.filter((e) => e.to === i && pos.has(e.from) && rows[r - 1].includes(e.from)).map((e) => pos.get(e.from)!)) ?? k - (row.length - 1) / 2]));
      row.sort((x, y) => at.get(x)! - at.get(y)! || x - y);
    }
    place(row);
  });
  if (rows.length > 1) {
    const at = new Map(rows[0].map((i) => [i, mean(edges.filter((e) => e.from === i && rows[1].includes(e.to)).map((e) => pos.get(e.to)!)) ?? pos.get(i)!]));
    rows[0].sort((x, y) => at.get(x)! - at.get(y)! || x - y);
  }
  return rows;
}

function Layered({ edges, width, pickedEdge, onEdge }: { edges: Edge[]; width: number; pickedEdge: number | null; onEdge: (e: number) => void }) {
  const { entries, narrow } = useContext(DCtx);
  const n = entries.length;
  // Left to right with the biggest tiles that fit (arrows short enough to lose their words if need be), otherwise top to bottom.
  const { tw, th, art, hgap } = useMemo(() => {
    const cols = layers(n, edges).length;
    const across = (
      [
        [false, 104],
        [false, 64],
        [true, 64],
        [true, 36],
      ] as const
    ).find(([small, gap]) => cols * sizes(small).tw + (cols - 1) * gap <= width);
    if (narrow || cols < 2 || !across) return { ...sizes(narrow), hgap: 0 };
    const size = sizes(across[0]);
    return { ...size, hgap: Math.min(104, Math.floor((width - cols * size.tw) / (cols - 1))) };
  }, [n, edges, narrow, width]);
  const layout = useMemo(() => {
    const rows = layers(n, edges);
    const boxes: Box[] = Array.from({ length: n }, () => ({ x: 0, y: 0, w: tw, h: th }));
    const gap = 12;
    const wideW = rows.length * tw + (rows.length - 1) * hgap;
    const tallest = Math.max(...rows.map((r) => r.length * th + (r.length - 1) * 18));
    if (hgap) {
      rows.forEach((row, c) => {
        const colH = row.length * th + (row.length - 1) * 18;
        row.forEach((i, k) => (boxes[i] = { x: c * (tw + hgap), y: (tallest - colH) / 2 + k * (th + 18), w: tw, h: th }));
      });
      return { boxes, w: wideW, h: tallest, vertical: false, row: false, bw: tw, bh: th };
    }
    // Top to bottom, an idea is a short card with its picture beside its name, as in a flowchart,
    // so a long chain stays within one screen.
    const widest = Math.max(...rows.map((r) => r.length));
    const cw = narrow ? Math.min(156, Math.floor((width - (widest - 1) * gap) / Math.max(1, widest))) : 176;
    if (cw >= 132 && widest * cw + (widest - 1) * gap <= width) {
      const ch = 54;
      let y = 0;
      let w = 0;
      rows.forEach((row, r) => {
        const rowW = row.length * cw + (row.length - 1) * gap;
        w = Math.max(w, rowW);
        row.forEach((i, k) => (boxes[i] = { x: k * (cw + gap), y, w: cw, h: ch, ...{ rowW } } as Box));
        y += ch;
        if (r < rows.length - 1) y += 58;
      });
      for (const b of boxes) b.x += (w - (b as Box & { rowW: number }).rowW) / 2;
      return { boxes, w, h: y, vertical: true, row: true, bw: cw, bh: ch };
    }
    const per = Math.max(1, Math.floor((width + gap) / (tw + gap)));
    let y = 0;
    let w = 0;
    rows.forEach((row, r) => {
      for (let s = 0; s < row.length; s += per) {
        const chunk = row.slice(s, s + per);
        const rowW = chunk.length * tw + (chunk.length - 1) * gap;
        w = Math.max(w, rowW);
        chunk.forEach((i, k) => (boxes[i] = { x: k * (tw + gap), y, w: tw, h: th, ...{ rowW } } as Box));
        y += th + (s + per < row.length ? 46 : 0);
      }
      if (r < rows.length - 1) y += narrow ? 50 : 64;
    });
    // Centre every row.
    for (const b of boxes) b.x += (w - (b as Box & { rowW: number }).rowW) / 2;
    return { boxes, w, h: y, vertical: true, row: false, bw: tw, bh: th };
  }, [n, edges, narrow, width, tw, th, hgap]);

  const wires = useMemo<Wire[]>(() => {
    const { boxes, vertical, bw, bh } = layout;
    // Arrows leave and arrive in the order of the ideas at their other ends, so they don't cross.
    const across = (i: number) => (vertical ? boxes[i].x : boxes[i].y);
    const outOf = (i: number) => edges.filter((e) => e.from === i).sort((x, y) => across(x.to) - across(y.to));
    const into = (i: number) => edges.filter((e) => e.to === i).sort((x, y) => across(x.from) - across(y.from));
    const spread = (list: Edge[], e: Edge, span: number) => (list.indexOf(e) - (list.length - 1) / 2) * Math.min(20, span / Math.max(1, list.length));
    return edges.map((e, k) => {
      const a = boxes[e.from];
      const b = boxes[e.to];
      const oa = spread(outOf(e.from), e, vertical ? bw - 28 : bh - 28);
      const ob = spread(into(e.to), e, vertical ? bw - 28 : bh - 28);
      let p: [P, P, P, P];
      if (vertical) {
        const ax = a.x + a.w / 2 + oa;
        const bx = b.x + b.w / 2 + ob;
        if (b.y >= a.y + a.h - 1) {
          const y1 = a.y + a.h;
          const y2 = b.y - 6;
          const bend = Math.max(18, (y2 - y1) * 0.5);
          p = [
            [ax, y1],
            [ax, y1 + bend],
            [bx, y2 - bend],
            [bx, y2],
          ];
        } else if (b.y + b.h <= a.y + 1) {
          const y1 = a.y;
          const y2 = b.y + b.h + 6;
          const bend = Math.max(18, (y1 - y2) * 0.5);
          p = [
            [ax, y1],
            [ax, y1 - bend],
            [bx, y2 + bend],
            [bx, y2],
          ];
        } else {
          // Same row: hop over the top.
          p = [
            [ax, a.y],
            [ax, a.y - 34],
            [bx, b.y - 40],
            [bx, b.y - 6],
          ];
        }
      } else {
        const ay = a.y + a.h / 2 + oa;
        const by = b.y + b.h / 2 + ob;
        if (b.x >= a.x + a.w - 1) {
          const x1 = a.x + a.w;
          const x2 = b.x - 6;
          const bend = (x2 - x1) * 0.5;
          p = [
            [x1, ay],
            [x1 + bend, ay],
            [x2 - bend, by],
            [x2, by],
          ];
        } else if (b.x + b.w <= a.x + 1) {
          const x1 = a.x;
          const x2 = b.x + b.w + 6;
          const bend = (x1 - x2) * 0.5;
          p = [
            [x1, ay],
            [x1 - bend, ay],
            [x2 + bend, by],
            [x2, by],
          ];
        } else {
          // Same column: loop round the left side.
          p = [
            [a.x, ay],
            [a.x - 44, ay],
            [b.x - 50, by],
            [b.x - 6, by],
          ];
        }
      }
      return { key: `${k}`, p, color: line(e.from), label: edges.length > n + 1 ? undefined : e.label, edge: k };
    });
  }, [layout, edges, n]);

  return (
    <Stage w={layout.w} h={layout.h} className="my-3">
      <Wires wires={wires} boxes={layout.boxes} w={layout.w} h={layout.h} pickedEdge={pickedEdge} onEdge={onEdge} />
      {layout.boxes.map((b, i) => (
        <Tile key={i} i={i} box={b} art={art} row={layout.row} />
      ))}
    </Stage>
  );
}

// ---------- cycle: a ring ----------

function Cycle({ width }: { width: number }) {
  const { entries, narrow, room } = useContext(DCtx);
  const n = entries.length;
  const full = n > 6 ? 560 : 480;
  // On a short window the ring is drawn smaller, with smaller tiles, as long as they still clear each other.
  const small = narrow || (room < full && n <= 8);
  const tight = small && n > (narrow ? 5 : 6);
  const { tw, th, art } = sizes(small, tight);
  const S = Math.min(width, narrow ? 360 : small ? Math.max(384, Math.min(room - 16, 440)) : full);
  const R = S / 2 - Math.max(tw, th) / 2 - 2;
  const angle = (i: number) => (i / n) * 2 * Math.PI - Math.PI / 2;
  const pt = (a: number, r = R): P => [S / 2 + r * Math.cos(a), S / 2 + r * Math.sin(a)];
  const boxes = entries.map((_, i) => {
    const [x, y] = pt(angle(i));
    return { x: x - tw / 2, y: y - th / 2, w: tw, h: th };
  });
  // Each arrow runs along the ring between two tiles, where there is room for one.
  const half = (Math.hypot(tw, th) / 2 + 2) / R;
  const step = (2 * Math.PI) / n;
  const gap = step - 2 * half;
  return (
    <Stage w={S} h={S} className="my-2">
      <svg className="pointer-events-none absolute inset-0" width={S} height={S} aria-hidden>
        <circle cx={S / 2} cy={S / 2} r={R} fill="none" stroke="var(--wire)" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="1 5" strokeLinecap="round" />
        {entries.map((_, i) => {
          const a1 = angle(i) + (gap > 0.12 ? half : step / 2 - 0.05);
          const a2 = angle(i) + (gap > 0.12 ? step - half : step / 2 + 0.05);
          const [x1, y1] = pt(a1);
          const [x2, y2] = pt(a2);
          const ang = ((a2 + Math.PI / 2) * 180) / Math.PI;
          return (
            <g key={i} fill="none" strokeLinecap="round">
              {gap > 0.12 && <path d={`M${x1},${y1} A${R},${R} 0 0 1 ${x2},${y2}`} stroke={line(i)} strokeWidth="1.5" />}
              <path d="M-6.5,-4.25 L2.5,0 L-6.5,4.25 z" transform={`translate(${x2} ${y2}) rotate(${ang})`} fill="var(--wire-head)" stroke="var(--wire-head)" strokeWidth="1" strokeLinejoin="round" />
            </g>
          );
        })}
      </svg>
      <span aria-hidden className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-text-2">
        <RefreshCw className={small ? "size-4" : "size-5"} strokeWidth={1.5} />
        <span className={cn("serif italic", small ? "text-[1rem]" : "text-[1.25rem]")}>Repeats</span>
      </span>
      {boxes.map((b, i) => (
        <Tile key={i} i={i} box={b} art={art} badge={i + 1} />
      ))}
    </Stage>
  );
}

// ---------- steps: a winding path ----------

function Steps({ width, loopBack = false }: { width: number; loopBack?: boolean }) {
  const { entries, narrow } = useContext(DCtx);
  const n = entries.length;
  // In one line when smaller tiles make that possible, otherwise winding over several.
  const oneLine = !narrow && n * 118 + (n - 1) * 44 > width && n * 92 + (n - 1) * 32 <= width;
  const { tw, th, art } = sizes(narrow || oneLine);
  const gx = narrow ? 26 : oneLine ? 32 : 44;
  const gy = 40;
  const per = Math.max(2, Math.min(narrow ? 3 : 8, Math.floor((width + gx) / (tw + gx)), n));
  const rows = Math.ceil(n / per);
  const W = per * tw + (per - 1) * gx;
  const boxes: Box[] = entries.map((_, i) => {
    const r = Math.floor(i / per);
    const k = i % per;
    const col = r % 2 ? per - 1 - k : k;
    return { x: col * (tw + gx), y: r * (th + gy), w: tw, h: th };
  });
  const H = rows * th + (rows - 1) * gy;
  const wires: Wire[] = boxes.slice(0, -1).map((a, i) => {
    const b = boxes[i + 1];
    let p: [P, P, P, P];
    if (Math.abs(a.y - b.y) < 1) {
      const right = b.x > a.x;
      const x1 = right ? a.x + a.w + 3 : a.x - 3;
      const x2 = right ? b.x - 7 : b.x + b.w + 7;
      const y = a.y + a.h / 2;
      p = [
        [x1, y],
        [x1 + (x2 - x1) / 3, y],
        [x1 + ((x2 - x1) * 2) / 3, y],
        [x2, y],
      ];
    } else {
      const x = a.x + a.w / 2;
      p = [
        [x, a.y + a.h + 3],
        [x, a.y + a.h + 14],
        [x, b.y - 18],
        [x, b.y - 7],
      ];
    }
    return { key: `${i}`, p, color: line(i) };
  });
  void loopBack;
  return (
    <Stage w={W} h={H} className="my-3">
      <Wires wires={wires} boxes={boxes} w={W} h={H} />
      {boxes.map((b, i) => (
        <Tile key={i} i={i} box={b} art={art} badge={i + 1} />
      ))}
    </Stage>
  );
}

// ---------- parts and types: a tree ----------

function Tree({ edges, width }: { edges: Edge[]; width: number }) {
  const { entries, narrow, room } = useContext(DCtx);
  const n = entries.length;
  const deep = useMemo(() => {
    const up = (i: number, seen: number[] = []): number => {
      const e = edges.find((x) => x.to === i);
      return e && !seen.includes(e.from) ? 1 + up(e.from, [...seen, i]) : 0;
    };
    return 1 + Math.max(0, ...entries.map((_, i) => up(i)));
  }, [entries, edges]);
  // The biggest tiles whose bottom row fits across; a deep tree on a short window is drawn smaller.
  const leafList = entries.map((_, i) => i).filter((i) => !edges.some((e) => e.from === i));
  const families = new Set(leafList.map((i) => edges.find((e) => e.to === i)?.from ?? -1)).size;
  const fits = (tw: number, gap: number) => leafList.length * (tw + gap) - gap + (narrow ? 10 : 22) * (families - 1) <= width;
  const small = (narrow && !fits(118, 14)) || deep * 122 + (deep - 1) * 44 > room;
  const tight = small && !fits(92, 8);
  const { tw, th, art } = sizes(small, tight);
  // Tiles so small their names can't be read become an outline instead.
  const unreadable = tight && Math.min(...entries.map((e) => labelSize(e.label, tw))) < 10.5;
  const vgap = small && !narrow ? 32 : 44;
  const layout = useMemo(() => {
    const kids = (i: number) => edges.filter((e) => e.from === i).map((e) => e.to);
    const roots = entries.map((_, i) => i).filter((i) => !edges.some((e) => e.to === i));
    const order = roots.length ? roots : [0];
    const gap = narrow ? 8 : 14;
    const slot = tw + gap;
    const boxes: (Box | null)[] = Array.from({ length: n }, () => null);
    const seen = new Set<number>();
    let leaf = 0;
    let depthMax = 0;
    // Families stand a little apart, so it's clear which parent each child belongs to.
    const apart = narrow ? 10 : 22;
    let shift = 0;
    let lastParent = -1;
    const place = (i: number, depth: number, parent = -1): number => {
      seen.add(i);
      depthMax = Math.max(depthMax, depth);
      const cs = kids(i).filter((c) => !seen.has(c));
      let x: number;
      if (!cs.length) {
        if (leaf > 0 && parent !== lastParent) shift += apart;
        lastParent = parent;
        x = leaf++ * slot + shift;
      } else {
        const xs = cs.map((c) => place(c, depth + 1, i));
        x = (xs[0] + xs[xs.length - 1]) / 2;
      }
      boxes[i] = { x, y: depth * (th + vgap), w: tw, h: th };
      return x;
    };
    for (const r of order) if (!seen.has(r)) place(r, 0);
    for (let i = 0; i < n; i++) if (!seen.has(i)) place(i, 0);
    return { boxes: boxes as Box[], w: leaf * slot - gap + shift, h: (depthMax + 1) * th + depthMax * vgap };
  }, [entries, edges, n, narrow, tw, th, vgap]);

  if (layout.w > width || unreadable) return <Outline edges={edges} />;
  const wires: Wire[] = edges.map((e, k) => {
    const a = layout.boxes[e.from];
    const b = layout.boxes[e.to];
    const x1 = a.x + a.w / 2;
    const x2 = b.x + b.w / 2;
    const y1 = a.y + a.h;
    const y2 = b.y - 6;
    return {
      key: `${k}`,
      p: [
        [x1, y1],
        [x1, y1 + vgap / 2],
        [x2, y2 - vgap / 2],
        [x2, y2],
      ],
      color: line(e.from),
    };
  });
  return (
    <Stage w={layout.w} h={layout.h} className="my-3">
      <Wires wires={wires} boxes={layout.boxes} w={layout.w} h={layout.h} />
      {layout.boxes.map((b, i) => (
        <Tile key={i} i={i} box={b} art={art} />
      ))}
    </Stage>
  );
}

/** A tree too wide for the screen, drawn as an indented outline instead. */
function Outline({ edges }: { edges: Edge[] }) {
  const { entries } = useContext(DCtx);
  const kids = (i: number) => edges.filter((e) => e.from === i).map((e) => e.to);
  const roots = entries.map((_, i) => i).filter((i) => !edges.some((e) => e.to === i));
  const seen = new Set<number>();
  const render = (i: number, depth: number): ReactNode => {
    if (seen.has(i) || depth > 6) return null;
    seen.add(i);
    const cs = kids(i);
    return (
      <li key={i}>
        <ChipNode i={i} />
        {cs.length > 0 && <ul className="ml-5 mt-1.5 space-y-1.5 border-l pl-3" style={{ borderColor: "var(--wire)" }}>{cs.map((c) => render(c, depth + 1))}</ul>}
      </li>
    );
  };
  return <ul className="my-2 space-y-1.5">{(roots.length ? roots : [0]).map((r) => render(r, 0))}</ul>;
}

// ---------- compare: two overlapping circles ----------

function Venn({ d }: { d: Diagram }) {
  const { entries, narrow } = useContext(DCtx);
  const col = (side: Item["side"]) => entries.map((_, i) => i).filter((i) => (d.items[i]?.side ?? "both") === side);
  const left = d.sides.left || "A";
  const right = d.sides.right || "B";
  const head = (text: string, cls: string) =>
    cls ? <div className="serif mb-2.5 truncate text-center text-[1.1875rem] leading-tight text-text">{text}</div> : <div className="ui mb-2.5 text-center text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-text-2">{text}</div>;
  const list = (side: Item["side"]) =>
    col(side).length ? (
      <div className="space-y-1.5">
        {col(side).map((i) => (
          <ChipNode key={i} i={i} />
        ))}
      </div>
    ) : (
      <p className="ui py-2 text-center text-[0.8125rem] text-muted">Nothing here</p>
    );
  if (narrow) {
    return (
      <div className="my-2 space-y-[-0.75rem]">
        <div className="venn-a rounded-[1.75rem] border p-3 pb-6">
          {head(left, "venn-a-head")}
          {list("left")}
        </div>
        <div className="venn-both relative z-10 mx-4 rounded-2xl border p-3">
          {head("Both", "")}
          {list("both")}
        </div>
        <div className="venn-b rounded-[1.75rem] border p-3 pt-6">
          {head(right, "venn-b-head")}
          {list("right")}
        </div>
      </div>
    );
  }
  return (
    // The shared column is narrower than the two sides, so what both have sits inside the overlap.
    <div className="relative my-3 grid grid-cols-[1fr_0.72fr_1fr] gap-0">
      <div aria-hidden className="venn-a absolute inset-y-0 left-0 w-[64%] rounded-[45%] border" />
      <div aria-hidden className="venn-b absolute inset-y-0 right-0 w-[64%] rounded-[45%] border" />
      <div className="relative px-5 py-10 pl-9">
        {head(left, "venn-a-head")}
        {list("left")}
      </div>
      <div className="relative px-2.5 py-10">
        {head("Both", "")}
        {list("both")}
      </div>
      <div className="relative px-5 py-10 pr-9">
        {head(right, "venn-b-head")}
        {list("right")}
      </div>
    </div>
  );
}

// ---------- timeline ----------

function Timeline({ d, width }: { d: Diagram; width: number }) {
  const { entries, narrow } = useContext(DCtx);
  const n = entries.length;
  const gx = 22;
  const { tw, th, art } = sizes(narrow || n * 118 + (n - 1) * gx > width);
  const W = n * tw + (n - 1) * gx;
  if (!narrow && W <= width) {
    const boxes = entries.map((_, i) => ({ x: i * (tw + gx), y: 54, w: tw, h: th }));
    return (
      <Stage w={W} h={54 + th} className="my-3">
        {/* The line runs through the dots, from the first date to the last. */}
        <div aria-hidden className="absolute top-[1.75rem] h-px" style={{ left: tw / 2, right: tw / 2, background: "var(--wire)" }} />
        {boxes.map((b, i) => (
          <div key={i} className="absolute flex flex-col items-center" style={{ left: b.x, top: 0, width: tw }}>
            <span className="ui relative z-10 h-5 max-w-full truncate px-1.5 text-[0.8125rem] font-semibold leading-5 tabular-nums text-text">
              {d.items[i]?.when || i + 1}
            </span>
            <span aria-hidden className="relative z-10 mt-1 size-2 rounded-full bg-ink ring-[3px] ring-[var(--canvas)]" />
            <span aria-hidden className="h-[1.375rem] w-px" style={{ background: line(i) }} />
          </div>
        ))}
        {boxes.map((b, i) => (
          <Tile key={i} i={i} box={b} art={art} />
        ))}
      </Stage>
    );
  }
  return (
    <ol className="relative my-2 ml-3 space-y-2.5 border-l pl-5" style={{ borderColor: "var(--wire)" }}>
      {entries.map((_, i) => (
        <li key={i} className="relative">
          <span aria-hidden className="absolute -left-[1.59rem] top-[0.3rem] size-2 rounded-full bg-ink ring-[3px] ring-[var(--canvas)]" />
          {d.items[i]?.when && <div className="ui mb-1 text-[0.8125rem] font-semibold tabular-nums text-text">{d.items[i].when}</div>}
          <ChipNode i={i} />
        </li>
      ))}
    </ol>
  );
}

// ---------- trend grid (e.g. periodic trends) ----------

/** Trend items that are examples, not the quantities themselves (those are the chips above the grid). */
function trendExamples(d: Diagram, items: Item[]): Item[] {
  const norm = (s: string) => s.trim().toLowerCase();
  const quantities = new Set(d.trends.map((t) => norm(t.quantity)));
  return items.filter((i) => !quantities.has(norm(i.label)));
}

function Trend({ d, items }: { d: Diagram; items: Item[] }) {
  const { selected, select, room } = useContext(DCtx);
  const [pickedTrend, setPicked] = useState(0);
  const trend = d.trends[Math.min(pickedTrend, d.trends.length - 1)];
  const placed = trendExamples(d, items).filter((i) => i.row > 0 && i.col > 0);
  const rows = Math.max(4, ...placed.map((i) => i.row));
  const cols = Math.max(6, ...placed.map((i) => i.col));
  // 0..1 strength of the quantity in a cell, following the trend's directions.
  const level = (r: number, c: number) => {
    if (!trend) return 0;
    const parts: number[] = [];
    const fx = cols > 1 ? (c - 1) / (cols - 1) : 0;
    const fy = rows > 1 ? (r - 1) / (rows - 1) : 0;
    if (trend.across !== "none") parts.push(trend.across === "increases" ? fx : 1 - fx);
    if (trend.down !== "none") parts.push(trend.down === "increases" ? fy : 1 - fy);
    return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0.5;
  };
  const word = (c: "increases" | "decreases" | "none") => (c === "none" ? "stays about the same" : c);
  const axis = (s: string, fallback: string) => s.replace(/[→↓]/g, "").trim() || fallback;
  const chip = (c: "increases" | "decreases") => (c === "increases" ? "bg-green-soft text-green" : "bg-coral-soft text-coral");
  return (
    <div className="my-2 space-y-3">
      {d.trends.length > 1 && (
        <div role="radiogroup" aria-label="Pick a trend" className="flex flex-wrap gap-2">
          {d.trends.map((t, i) => (
            <button
              key={t.quantity}
              type="button"
              role="radio"
              aria-checked={i === pickedTrend}
              onClick={() => setPicked(i)}
              className={cn(
                "ui h-9 rounded-pill border-2 px-3.5 text-[0.8125rem] font-bold transition-colors",
                i === pickedTrend ? "border-primary bg-primary text-on-primary" : "border-border bg-surface text-text-2 hover:border-primary",
              )}
            >
              {t.quantity}
            </button>
          ))}
        </div>
      )}
      <div
        className="mx-auto grid max-w-lg grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-2"
        style={Number.isFinite(room) ? { width: Math.max(300, ((room - 180) * cols) / rows + 56), maxWidth: "min(100%, 32rem)" } : undefined}
      >
        <span />
        <div className="ui flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.8125rem] font-bold text-text-2">
          <span className="flex items-center gap-1">
            {axis(d.axes.x, "Across")} <ArrowRight className="size-4 shrink-0" aria-hidden />
          </span>
          {trend && trend.across !== "none" && (
            <span className={cn("rounded-pill px-2 py-0.5", chip(trend.across))}>
              {trend.quantity} {trend.across}
            </span>
          )}
        </div>
        <div className="ui flex flex-col items-center gap-1 text-[0.8125rem] font-bold text-text-2 [writing-mode:vertical-rl]">
          <span className="flex items-center gap-1">
            {axis(d.axes.y, "Down")} <ArrowRight className="size-4 shrink-0" aria-hidden />
          </span>
          {trend && trend.down !== "none" && (
            <span className={cn("rounded-pill px-0.5 py-2", chip(trend.down))}>
              {trend.quantity} {trend.down}
            </span>
          )}
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-hidden={!placed.length}>
          {Array.from({ length: rows * cols }, (_, k) => {
            const r = Math.floor(k / cols) + 1;
            const c = (k % cols) + 1;
            const it = placed.find((p) => p.row === r && p.col === c);
            const idx = it ? items.indexOf(it) : -1;
            const strength = level(r, c);
            const bg = `color-mix(in srgb, var(--primary) ${Math.round(8 + strength * 76)}%, var(--surface))`;
            return it ? (
              <button
                key={k}
                type="button"
                data-node={it.label}
                aria-pressed={selected === idx}
                onClick={() => select(idx)}
                className={cn(
                  "ui flex aspect-square min-w-0 flex-col items-center justify-center rounded-lg border-2 border-ink/70 text-[0.6875rem] font-bold leading-tight sm:text-[0.8125rem]",
                  selected === idx && "ring-4 ring-primary/40",
                )}
                style={{ background: bg, color: strength > 0.5 ? "var(--on-primary)" : "var(--text)" }}
              >
                <span className="max-w-full truncate px-0.5" title={it.label}>
                  {it.label}
                </span>
                {it.value && <span className="max-w-full truncate px-0.5 text-[0.5625rem] font-bold opacity-80 sm:text-[0.6875rem]">{it.value}</span>}
              </button>
            ) : (
              <span key={k} className="aspect-square rounded-lg" style={{ background: bg }} />
            );
          })}
        </div>
      </div>
      {trend && (
        <p className="rounded-2xl bg-surface-2 px-4 py-3 text-[0.875rem] leading-snug" aria-live="polite">
          <b>{trend.quantity}</b> {word(trend.across)} {axis(d.axes.x, "across").toLowerCase()} and {word(trend.down)} {axis(d.axes.y, "down").toLowerCase()}. Darker = more.
          {trend.why && <span className="mt-1 block text-text-2">Why: {trend.why}</span>}
        </p>
      )}
    </div>
  );
}

// ---------- balance: a drawn pair of scales (or a reaction arrow) ----------

function Balance({ d }: { d: Diagram }) {
  const { entries, narrow } = useContext(DCtx);
  const { tw, th, art } = sizes(narrow, narrow);
  const side = (s: "left" | "right") => entries.map((_, i) => i).filter((i) => ((d.items[i]?.side ?? "both") === "both" ? s === "left" : d.items[i].side === s));
  const relation = d.relation.trim() || "=";
  const equal = relation === "=";
  const pan = (list: number[]) => (
    <div className="flex min-w-0 flex-1 flex-col items-center">
      <div className="flex flex-wrap items-end justify-center gap-x-1 gap-y-2">
        {list.map((i, k) => (
          <div key={i} className="flex items-center gap-1">
            {k > 0 && (
              <span className="ui text-xl font-extrabold text-text-2" aria-hidden>
                +
              </span>
            )}
            <div className="flex flex-col items-center gap-1">
              <div className="relative" style={{ width: tw, height: th }}>
                <Tile i={i} box={{ x: 0, y: 0, w: tw, h: th }} art={art} />
              </div>
              {d.items[i]?.value && (
                <span
                  className={cn(
                    "ui rounded-pill px-2 py-0.5 text-[0.8125rem] font-extrabold tabular-nums",
                    /^\s*[-−]/.test(d.items[i].value) ? "bg-coral-soft text-coral" : "bg-green-soft text-green",
                  )}
                >
                  {d.items[i].value}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
      {equal && <div aria-hidden className="mt-2 h-3.5 w-full max-w-[17rem] rounded-b-[2rem] border-2 border-t-0 border-[var(--art-ink)] bg-[#F5B300]" />}
    </div>
  );
  return (
    <div className="my-3">
      <div className={cn("flex gap-2", equal ? "items-end" : "items-center")}>
        {pan(side("left"))}
        <span
          className={cn("ui flex shrink-0 items-center justify-center font-extrabold", equal ? "mb-8 size-10 rounded-pill bg-ink text-xl text-on-ink" : "text-3xl text-text-2")}
          aria-label={equal ? "equals" : "becomes"}
        >
          {equal ? "=" : <ArrowRight className="size-8" strokeWidth={3} aria-hidden />}
        </span>
        {pan(side("right"))}
      </div>
      {equal && (
        <svg viewBox="0 0 400 74" className="mx-auto block h-auto w-full max-w-2xl" aria-hidden>
          <g fill="none" stroke="var(--art-ink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M92 0v20M308 0v20" />
            <rect x="60" y="18" width="280" height="10" rx="5" fill="#C9D1DB" />
            <path d="M200 24l-22 40h44z" fill="#8792A2" />
            <path d="M150 66h100" strokeWidth="6" />
            <circle cx="200" cy="23" r="7" fill="#F5B300" />
          </g>
        </svg>
      )}
    </div>
  );
}

// ---------- graph: curves by shape ----------

const SHAPES: Record<Diagram["curves"][number]["shape"], (t: number) => number> = {
  rising: (t) => 0.12 + 0.76 * t,
  falling: (t) => 0.88 - 0.76 * t,
  peak: (t) => 0.14 + 0.76 * Math.sin(Math.PI * t) ** 1.4,
  valley: (t) => 0.88 - 0.72 * Math.sin(Math.PI * t) ** 1.4,
  flat: () => 0.5,
  s_curve: (t) => 0.1 + 0.8 / (1 + Math.exp(-11 * (t - 0.5))),
  exponential: (t) => 0.08 + 0.84 * t ** 3,
  decay: (t) => 0.08 + 0.84 * (1 - t) ** 3,
};

function Graph({ d }: { d: Diagram }) {
  const { entries, selected, select, quiz, room } = useContext(DCtx);
  const curves = d.curves ?? [];
  const [picked, setPicked] = useState<number | null>(null);
  const X0 = 58;
  const Y0 = 262;
  const GW = 310;
  const GH = 232;
  const px = (t: number) => X0 + t * GW;
  const py = (v: number) => Y0 - v * GH;
  const fn = (k: number) => SHAPES[curves[k]?.shape] ?? SHAPES.rising;
  const path = (k: number) => Array.from({ length: 41 }, (_, s) => `${s ? "L" : "M"}${px(s / 40).toFixed(1)},${py(fn(k)(s / 40)).toFixed(1)}`).join(" ");
  // Points: on a named curve at their place along x, or where the first two curves cross.
  const points = entries
    .map((e, i) => {
      const it = d.items[i];
      if (!it) return null;
      const k = curves.findIndex((c) => c.name.trim().toLowerCase() === it.parent.trim().toLowerCase());
      if (k >= 0) {
        const t = it.col > 0 ? Math.min(0.94, Math.max(0.06, it.col / 20)) : 0.5;
        return { i, x: px(t), y: py(fn(k)(t)), color: line(k) };
      }
      if (!it.parent.trim() && curves.length >= 2 && (it.col > 0 || /equilibrium|cross|intersect|break-?even|optimum/i.test(`${e.label} ${e.detail}`))) {
        let best = 0.5;
        let gap = Infinity;
        for (let s = 2; s <= 38; s++) {
          const g = Math.abs(fn(0)(s / 40) - fn(1)(s / 40));
          if (g < gap) [gap, best] = [g, s / 40];
        }
        return { i, x: px(best), y: py(fn(0)(best)), color: "var(--art-ink)" };
      }
      return null;
    })
    .filter((p): p is { i: number; x: number; y: number; color: string } => !!p);
  const cur = picked !== null ? curves[picked] : null;
  return (
    <div className="my-2">
      <svg
        viewBox="0 0 400 300"
        className="mx-auto block h-auto w-full max-w-xl"
        role="img"
        aria-label={`Graph of ${d.axes.y || "y"} against ${d.axes.x || "x"}`}
        style={{ fontFamily: "var(--font-ui)", maxWidth: Number.isFinite(room) ? Math.min(576, ((room - 64) * 4) / 3) : undefined }}
      >
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <path key={g} d={`M${X0} ${py(g)}H${X0 + GW}M${px(g)} ${Y0}V${Y0 - GH}`} stroke="var(--border)" strokeWidth="1" />
        ))}
        <g fill="none" stroke="var(--text)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${X0} ${Y0 - GH - 12}V${Y0}H${X0 + GW + 12}`} />
          <path d={`M${X0 - 5} ${Y0 - GH - 5}l5-8 5 8M${X0 + GW + 5} ${Y0 - 5}l8 5-8 5`} />
        </g>
        <text x={X0 + GW / 2} y={Y0 + 26} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--text)">
          {d.axes.x.replace(/[→↓]/g, "").trim() || "x"}
        </text>
        <text transform={`translate(${X0 - 22} ${Y0 - GH / 2}) rotate(-90)`} textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--text)">
          {d.axes.y.replace(/[→↓]/g, "").trim() || "y"}
        </text>
        {curves.map((c, k) => (
          <path key={k} d={path(k)} fill="none" stroke={line(k)} strokeWidth={picked === k ? 6 : 4} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {points.map((p) => {
          const hidden = !!quiz && !quiz.found.has(p.i);
          const on = selected === p.i;
          return (
            <g
              key={p.i}
              role="button"
              tabIndex={0}
              aria-label={hidden ? "Unnamed point" : entries[p.i].label}
              data-node={hidden ? undefined : entries[p.i].label}
              onClick={() => select(p.i)}
              onKeyDown={(ev) => (ev.key === "Enter" || ev.key === " ") && select(p.i)}
              className="cursor-pointer outline-none"
            >
              <path d={`M${X0} ${p.y}H${p.x}V${Y0}`} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
              <circle cx={p.x} cy={p.y} r="16" fill="transparent" />
              <circle cx={p.x} cy={p.y} r={on ? 8 : 6.5} fill={on ? "var(--primary)" : "var(--surface)"} stroke={p.color} strokeWidth="3" />
              {!hidden && (
                <text x={p.x + 11} y={p.y - 10} fontSize="12" fontWeight="800" fill="var(--text)" stroke="var(--surface)" strokeWidth="4" paintOrder="stroke">
                  {entries[p.i].label.slice(0, 22)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {curves.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {curves.map((c, k) => (
            <button
              key={k}
              type="button"
              aria-pressed={picked === k}
              onClick={() => setPicked(picked === k ? null : k)}
              className={cn("ui flex h-9 items-center gap-2 rounded-pill border-2 px-3 text-[0.8125rem] font-bold", picked === k ? "border-primary bg-primary-soft" : "border-border bg-surface")}
            >
              <span aria-hidden className="h-1.5 w-5 rounded-pill" style={{ background: line(k) }} />
              {c.name}
            </button>
          ))}
        </div>
      )}
      {cur?.why && (
        <p className="mt-2 rounded-2xl bg-surface-2 px-4 py-3 text-[0.875rem] leading-snug" aria-live="polite">
          <b>{cur.name}:</b> {cur.why}
        </p>
      )}
    </div>
  );
}

// ---------- formula: the equation with every symbol tappable ----------

function Formula({ d }: { d: Diagram }) {
  const { entries, selected, select, quiz } = useContext(DCtx);
  const tokens = (d.relation.match(/[A-Za-zΑ-ω]+(?:_[A-Za-z0-9]+)?|[0-9]+(?:\.[0-9]+)?|\S/g) ?? []).slice(0, 40);
  const used = new Set<number>();
  return (
    <div
      className="my-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-3 text-center font-display text-4xl font-extrabold sm:text-[2.5rem]"
      role="group"
      aria-label={`Formula: ${d.relation}`}
    >
      {tokens.map((t, k) => {
        const i = entries.findIndex((e, idx) => e.symbol === t && !used.has(idx));
        const j = i >= 0 ? i : entries.findIndex((e) => e.symbol === t);
        if (j < 0)
          return (
            <span key={k} className="text-text-2">
              {t === "*" ? "×" : t}
            </span>
          );
        used.add(j);
        const hidden = !!quiz && !quiz.found.has(j);
        return (
          <button
            key={k}
            type="button"
            data-node={hidden ? undefined : entries[j].label}
            aria-label={hidden ? `Symbol ${t}` : `${t}: ${entries[j].label}`}
            aria-pressed={selected === j}
            onClick={() => select(j)}
            className={cn(
              "diagram-node min-w-12 rounded-2xl border-2 px-3 py-2 italic transition-transform hover:-translate-y-0.5",
              tone(j),
              selected === j && !quiz && "is-picked",
              quiz?.found.has(j) && "is-found",
              quiz?.wrong === j && "art-shake !border-coral",
            )}
          >
            {t}
          </button>
        );
      })}
    </div>
  );
}

// ---------- lists beside or under the picture ----------

const foldHead = "ui flex h-10 cursor-pointer list-none items-center gap-2 text-[0.875rem] text-text-2 transition-colors hover:text-text [&::-webkit-details-marker]:hidden";

/** The names of the parts and nothing else: tapping one says what it means. */
function Legend({ title, numbered, only, flow = false }: { title: string; numbered?: boolean; only?: number[]; flow?: boolean }) {
  const { entries, selected, select, narrow, room } = useContext(DCtx);
  const list = (only ?? entries.map((_, i) => i)).filter((i) => entries[i] && !(numbered && entries[i].shown) && entries.filter((e) => e.label === entries[i].label).length === 1); // an arrow's word said five times names nothing
  if (!list.length) return null;
  // Under a small picture the names run on like a line of text; beside a big one they are a column, or two.
  const two = narrow || list.length > 7 || list.length * 38 + 120 > room;
  return (
    <section aria-label={title}>
      <p className={cn("text-[0.8125rem] text-text-2", flow ? "mt-3 px-0.5" : "px-0.5")}>{title}</p>
      <ul className={cn("mt-1.5 grid border-t border-border", flow || two ? "grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-5" : "grid-cols-1")}>
        {list.map((i) => {
          const e = entries[i];
          return (
            <li key={i} className="min-w-0">
              <button
                type="button"
                data-row={e.label}
                aria-pressed={selected === i}
                title={e.extra ? "Not in your notes" : undefined}
                onClick={() => select(i)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2.5 border-b border-border py-1.5 pr-1 text-left text-[0.875rem] leading-tight transition-colors",
                  selected === i ? "font-semibold text-text" : e.extra ? "text-text-2 hover:text-text" : "text-text hover:text-text-2",
                )}
              >
                {numbered && e.side ? (
                  <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
                    {e.tone ? <rect x="5" y="5" width="14" height="14" rx="3.5" className={`visual-f${(e.tone - 1) % 6}`} fillOpacity="0.3" strokeWidth="0" /> : <circle cx="12" cy="12" r="3" className="fill-text-2" />}
                  </svg>
                ) : numbered ? (
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-[0.4375rem] text-[0.75rem] font-semibold tabular-nums",
                      selected === i ? "bg-text text-surface" : "text-text shadow-[inset_0_0_0_1px_var(--border-strong)]",
                    )}
                    aria-hidden
                  >
                    {list.filter((j) => !entries[j].side && list.indexOf(j) <= list.indexOf(i)).length}
                  </span>
                ) : (
                  <EntryArt entry={e} size={24} className="shrink-0" />
                )}
                <span className="min-w-0 [overflow-wrap:break-word]">
                  {e.symbol && <span className="mr-1.5 font-display italic">{e.symbol}</span>}
                  {e.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Every idea with its picture and explanation, so nothing is just a word. */
function KeyList({ title, numbered, only, open }: { title: string; numbered?: boolean; only?: number[]; open: (rows: number) => boolean }) {
  const { entries, selected, select } = useContext(DCtx);
  const list = (only ?? entries.map((_, i) => i)).filter((i) => entries[i]);
  if (!list.length) return null;
  return (
    <details className="group mt-1" open={open(list.length)}>
      <summary className={foldHead}>
        <ChevronRight className="size-4 text-muted transition-transform duration-150 group-open:rotate-90" strokeWidth={2} aria-hidden />
        <span>{title}</span>
        <span className="tabular-nums text-muted">{list.length}</span>
      </summary>
      <div className="mt-1 grid gap-x-4 gap-y-1 pb-1 sm:grid-cols-2">
        {list.map((i) => {
          const e = entries[i];
          const detail = stripLabel(e.label, e.detail);
          return (
            <button
              key={i}
              type="button"
              data-row={e.label}
              aria-pressed={selected === i}
              onClick={() => select(i)}
              className={cn("flex w-full items-start gap-3 rounded-2xl p-2 text-left transition-colors", selected === i ? "bg-[var(--track)]" : "hover:bg-[var(--track)]")}
            >
              <span className="relative shrink-0">
                <EntryArt entry={e} size={40} />
                {numbered && (
                  <span className="absolute -left-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[0.8125rem] font-semibold tabular-nums text-on-primary">
                    {i + 1}
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1 pt-0.5">
                <span className="ui flex flex-wrap items-center gap-x-2 text-[0.875rem] font-semibold leading-snug text-text">
                  {e.symbol && <span className="font-display italic text-[var(--accent-text,var(--primary-text))]">{e.symbol}</span>}
                  {e.label}
                  {e.extra && <span className="ui text-[0.8125rem] font-normal text-muted">Not in your notes</span>}
                </span>
                {detail && <span className="mt-0.5 block text-[0.875rem] leading-snug text-text-2">{detail}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </details>
  );
}

/** Each arrow written out: from, verb, to, and the reason it holds. */
function Connections({ edges, picked, onPick, open }: { edges: Edge[]; picked: number | null; onPick: (e: number) => void; open: (rows: number) => boolean }) {
  const { entries } = useContext(DCtx);
  if (!edges.length) return null;
  return (
    <details className="group mt-1" open={open(edges.length)}>
      <summary className={foldHead}>
        <ChevronRight className="size-4 text-muted transition-transform duration-150 group-open:rotate-90" strokeWidth={2} aria-hidden />
        <span>How they connect</span>
        <span className="tabular-nums text-muted">{edges.length}</span>
      </summary>
      <ol className="mt-1 grid gap-x-4 gap-y-1 pb-1 sm:grid-cols-2">
        {edges.map((e, k) => (
          <li key={k}>
            <button
              type="button"
              onClick={() => onPick(k)}
              aria-pressed={picked === k}
              className={cn("w-full rounded-2xl p-2.5 text-left transition-colors", picked === k ? "bg-[var(--track)]" : "hover:bg-[var(--track)]")}
            >
              <span className="ui flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[0.875rem] font-semibold text-text">
                <EntryArt entry={entries[e.from]} size={22} />
                {entries[e.from].label}
                <span className="font-normal text-text-2">{e.label || "leads to"}</span>
                <ArrowRight className="size-3.5 shrink-0" style={{ color: line(e.from) }} strokeWidth={2.5} aria-hidden />
                <EntryArt entry={entries[e.to]} size={22} />
                {entries[e.to].label}
              </span>
              {e.why && <span className="mt-1 block text-[0.875rem] leading-snug text-text-2">{e.why}</span>}
            </button>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** The connection being read about, drawn over an illustration: both parts ringed, an arrow from one to the other. */
function PictureLink({ from, to }: { from: { x: number; y: number }; to: { x: number; y: number } }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 40) return null;
  const [ux, uy] = [dx / len, dy / len];
  const R = 30;
  // A gentle bow, so it doesn't lie on the picture's own arrows.
  const bow = Math.min(90, len * 0.2);
  const c: P = [(from.x + to.x) / 2 + uy * bow, Math.max(16, (from.y + to.y) / 2 - ux * bow)];
  const away = (p: { x: number; y: number }, r: number): P => {
    const l = Math.hypot(c[0] - p.x, c[1] - p.y) || 1;
    return [p.x + ((c[0] - p.x) / l) * r, p.y + ((c[1] - p.y) / l) * r];
  };
  const [x1, y1] = away(from, R + 4);
  const [x2, y2] = away(to, R + 12);
  const ang = (Math.atan2(y2 - c[1], x2 - c[0]) * 180) / Math.PI;
  const d = `M${x1} ${y1}Q${c[0]} ${c[1]} ${x2} ${y2}`;
  return (
    <g aria-hidden className="pointer-events-none" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {[
        { stroke: "#fffdf9", w: 6.5 },
        { stroke: "var(--art-ink)", w: 2.5 },
      ].map(({ stroke, w }) => (
        <g key={stroke} stroke={stroke} strokeWidth={w}>
          <circle cx={from.x} cy={from.y} r={R} />
          <circle cx={to.x} cy={to.y} r={R} />
          <path d={d} />
          <path d="M-10 -6.5L2 0L-10 6.5z" fill={stroke} transform={`translate(${x2} ${y2}) rotate(${ang})`} />
        </g>
      ))}
    </g>
  );
}

// ---------- the diagram ----------

type View = "picture" | "diagram";

function shuffle<T>(xs: T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const toolBtn = "inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[0.875rem] font-medium transition-colors";
const toolOff = "text-text shadow-[inset_0_0_0_1px_var(--border-strong)] hover:bg-[var(--track)]";

/** Drawings that sit well in a column, with their key beside them. The rest use the whole width. */
const BESIDE: Diagram["kind"][] = ["cycle", "graph", "trend"];
/** A figure at least this wide (px) has room for a column beside its drawing. */
const ASIDE_FROM = 720;
const MIN_ART = 288;

/**
 * A whole figure: the picture (illustration or template diagram), what the tapped part means,
 * a step-by-step player, a label quiz, and the written key beside or under it.
 */
export function DiagramView({
  diagram,
  sketch,
  compact = false,
  titled = true,
  onRedraw,
  onSketch,
  sketching = false,
  diagramNonce = 0,
  heading,
  tools,
  bare = false,
  link,
  chrome = 24,
  className,
}: {
  diagram: Diagram;
  /** A picture the AI composed for this topic. */
  sketch?: Sketch;
  compact?: boolean;
  titled?: boolean;
  onRedraw?: () => void;
  /** Ask the AI to draw a picture (offered when the app has no illustration for the topic). */
  onSketch?: () => void;
  sketching?: boolean;
  /** Changes when the student asks for another template: switches to the diagram view. */
  diagramNonce?: number;
  /** The figure's name, at the start of the toolbar. */
  heading?: ReactNode;
  /** More controls for the toolbar (redraw). */
  tools?: ReactNode;
  /** Only the drawing and its controls: no list of parts and no summary (the caller explains it). */
  bare?: boolean;
  /** The connection being talked about, by the names of its ideas: lit up in the drawing. */
  link?: { from: string; to: string } | null;
  /** Rem of the window that everything except the drawing takes up; the drawing's height is what is left. */
  chrome?: number;
  className?: string;
}) {
  const [figRef, figWidth] = useSize<HTMLElement>();
  const [boxRef, width, height] = useSize<HTMLDivElement>();
  const windowHeight = useWindowHeight();
  const narrow = width > 0 && width < 560;
  // The toolbar goes by the whole figure: a drawing with its key beside it is narrow, its toolbar isn't.
  const smallFig = figWidth > 0 ? figWidth < 640 : narrow;

  const items = useMemo(() => {
    const seen = new Set<string>();
    return diagram.items.filter((i) => i.label.trim() && !seen.has(key(i.label)) && seen.add(key(i.label)));
  }, [diagram.items]);
  const d = useMemo(() => ({ ...diagram, items, curves: diagram.curves ?? [] }), [diagram, items]);
  // Labels are matched loosely: a model may write "sunlight" in an arrow and "Sunlight" on the item.
  const index = useMemo(() => {
    const m = new Map(items.map((it, i) => [key(it.label), i]));
    return { get: (label: string) => m.get(key(label)) };
  }, [items]);
  const edges = useMemo<Edge[]>(() => {
    const raw = d.kind === "hierarchy" ? items.filter((i) => i.parent.trim() && key(i.parent) !== key(i.label)).map((i) => ({ from: i.parent, to: i.label, label: "", why: "" })) : d.edges;
    const seen = new Set<string>();
    return raw
      .map((e) => ({ from: index.get(e.from) ?? -1, to: index.get(e.to) ?? -1, label: e.label, why: e.why ?? "" }))
      .filter((e) => e.from >= 0 && e.to >= 0 && e.from !== e.to && !seen.has(`${e.from}>${e.to}`) && seen.add(`${e.from}>${e.to}`));
  }, [d, items, index]);
  // Templates that need data they didn't get fall back to plain steps.
  const kind =
    (d.kind === "cause_effect" && !edges.length) || (d.kind === "trend" && !d.trends.length) || (d.kind === "graph" && !d.curves.length) || (d.kind === "formula" && !d.relation.trim())
      ? "process"
      : d.kind;

  // A detailed textbook plate (body, cell, heart…) wins over a hand-drawn scene of the same subject.
  // A picture the AI asked an engine for (graph, geometry, map, a named plate) comes first.
  const world = useWorld(diagram.visual?.type === "map");
  const drawn = useMemo(() => fitVisual(diagram.visual, d.title, items, world), [diagram.visual, d.title, items, world]);
  const plate = useMemo(() => drawn ?? fitPlate(d.title, items), [drawn, d.title, items]);
  const fit = useMemo(() => (plate ? null : fitScene(d.title, items)), [plate, d.title, items]);
  const hasPicture = !!plate || !!fit || !!sketch;
  const [view, setView] = useState<View | null>(null);
  // A plate the topic only names (none of the notes' ideas are on it) opens first only where it is the clearer view.
  const plateNamed = !drawn && !!plate && plate.entries.filter((e) => e.item >= 0).length < 2 && ["timeline", "compare", "graph", "trend", "formula", "balance"].includes(d.kind);
  const shown: View = view ?? (hasPicture && !plateNamed ? "picture" : "diagram");

  const itemEntries = useMemo<Entry[]>(
    () => items.map((it) => ({ label: it.label, detail: it.detail, icon: it.icon, symbol: kind === "formula" && it.value.trim() ? it.value.trim() : undefined })),
    [items, kind],
  );
  const sceneEntries = useMemo<Entry[]>(
    () => (fit ? fit.entries.map((e) => ({ label: e.label, detail: e.detail, icon: e.item >= 0 ? items[e.item].icon : undefined, extra: e.item < 0 })) : []),
    [fit, items],
  );
  const drawnEntries = useMemo<Entry[]>(() => (sketch ? sketchEntries(sketch).map((e) => ({ label: e.label, detail: e.detail })) : []), [sketch]);
  const plateEntries = useMemo<Entry[]>(() => (plate ? plate.entries.map((e) => ({ label: e.label, detail: e.detail, icon: e.item >= 0 ? items[e.item].icon : undefined, extra: e.item < 0, shown: !!e.part.inside, side: !!e.part.side, tone: e.part.tone })) : []), [plate, items]);
  const pictureIs = plate ? "plate" : fit ? "scene" : sketch ? "sketch" : "none";
  const entries = shown === "diagram" ? itemEntries : pictureIs === "plate" ? plateEntries : pictureIs === "scene" ? sceneEntries : drawnEntries;

  const [selected, setSelected] = useState<number | null>(null);
  const [pickedEdge, setPickedEdge] = useState<number | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [playing, setPlaying] = useState(false);

  const reset = () => {
    setSelected(null);
    setPickedEdge(null);
    setQuiz(null);
    setPlaying(false);
  };
  const switchTo = (v: View) => {
    reset();
    setView(v);
  };
  // A redrawn diagram starts fresh.
  const stamp = `${d.kind}|${items.map((i) => i.label).join("|")}`;
  const lastStamp = useRef(stamp);
  useEffect(() => {
    if (lastStamp.current === stamp) return;
    lastStamp.current = stamp;
    setSelected(null);
    setPickedEdge(null);
    setQuiz(null);
    setPlaying(false);
  }, [stamp]);
  // The student asked for another template: show it.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a request from outside (the Redraw menu) switches the view
    if (diagramNonce) setView("diagram");
  }, [diagramNonce]);

  // Which entries can be stepped through or quizzed, in teaching order.
  const order = useMemo(() => {
    const all = entries.map((_, i) => i);
    if (shown === "picture") return all;
    if (kind === "cause_effect") return layers(entries.length, edges).flat();
    if (kind === "graph") return [];
    if (kind === "trend") return [];
    return all;
  }, [entries, shown, kind, edges]);
  const canQuiz = !compact && order.length >= 3 && !(shown === "picture" && pictureIs === "sketch");
  const canPlay = !compact && order.length >= 2;

  const wrongTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => void (wrongTimer.current && clearTimeout(wrongTimer.current)), []);

  const select = (i: number) => {
    setPickedEdge(null);
    if (quiz) {
      if (quiz.at >= quiz.order.length || quiz.found.has(i)) return;
      const target = quiz.order[quiz.at];
      if (i === target) {
        setQuiz({ ...quiz, found: new Set(quiz.found).add(i), at: quiz.at + 1, wrong: null });
      } else {
        setQuiz({ ...quiz, wrong: i, misses: quiz.wrong === null || quiz.wrong !== i ? quiz.misses + 1 : quiz.misses });
        if (wrongTimer.current) clearTimeout(wrongTimer.current);
        wrongTimer.current = setTimeout(() => setQuiz((q) => (q ? { ...q, wrong: null } : q)), 1600);
      }
      return;
    }
    setPlaying(false);
    setSelected((cur) => (cur === i ? null : i));
  };
  const pickEdge = (k: number) => {
    setPlaying(false);
    setSelected(null);
    setPickedEdge((cur) => (cur === k ? null : k));
  };

  const startQuiz = () => {
    setPlaying(false);
    setSelected(null);
    setPickedEdge(null);
    setQuiz({ order: shuffle(order), at: 0, found: new Set(), wrong: null, misses: 0 });
  };
  const playAt = selected !== null ? order.indexOf(selected) : -1;
  const stepTo = (k: number) => setSelected(order[(k + order.length) % order.length]);
  const startPlay = () => {
    setQuiz(null);
    setPickedEdge(null);
    setSelected(order[playAt >= 0 && playAt < order.length - 1 ? playAt : 0]);
    setPlaying(true);
  };
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (playAt >= order.length - 1) setPlaying(false);
      else setSelected(order[playAt + 1]);
    }, 3600);
    return () => clearTimeout(t);
  }, [playing, playAt, order]);

  // A tree narrow enough goes beside its key; a wide one needs the whole width.
  // A chain too long to run across is drawn top to bottom, which leaves room for its key beside it.
  const chainRows = useMemo(() => (kind === "cause_effect" ? layers(items.length, edges) : []), [kind, items.length, edges]);
  const chainBeside = chainRows.length > 1 && chainRows.length * 92 + (chainRows.length - 1) * 36 > figWidth - 40 && Math.max(...chainRows.map((r) => r.length)) * 188 <= figWidth - 316;
  const leaves = items.filter((it) => !edges.some((e) => items[e.from].label === it.label)).length;
  const beside =
    !compact &&
    !bare &&
    figWidth >= ASIDE_FROM &&
    (shown === "picture" ? hasPicture && pictureIs !== "plate" : kind === "hierarchy" ? leaves * 132 <= figWidth - 276 : kind === "cause_effect" ? chainBeside : BESIDE.includes(kind));
  // What sits under a drawing that uses the whole width takes some of its height.
  const under = beside || bare ? 0 : 6;
  const room = compact || !windowHeight ? Infinity : Math.max(MIN_ART, windowHeight - (chrome + under) * 16);
  const artWidth = compact ? undefined : `calc(max(${MIN_ART / 16}rem, 100svh - ${chrome + under}rem) * 1.6)`;

  const lit = useMemo(() => {
    if (!link) return [];
    const at = [link.from, link.to].map((l) => entries.findIndex((e) => key(e.label) === key(l)));
    return at.every((i) => i >= 0) ? at : [];
  }, [link, entries]);
  const litEdge = lit.length ? edges.findIndex((e) => e.from === lit[0] && e.to === lit[1]) : -1;

  const ctx: Ctx = { entries, selected, select, quiz, narrow, room, lit: shown === "diagram" ? lit : [] };
  const sel = selected !== null ? entries[selected] : null;
  const edge = pickedEdge !== null && shown === "diagram" ? edges[pickedEdge] : null;
  const quizDone = !!quiz && quiz.at >= quiz.order.length;
  const quizTarget = quiz && !quizDone ? entries[quiz.order[quiz.at]] : null;
  const firstTry = quiz ? Math.max(0, quiz.order.length - quiz.misses) : 0;
  const label = shown === "picture" ? (plate ? plate.plate.title : fit ? fit.scene.title : (sketch?.title ?? "Picture")) : KIND_LABEL[kind];

  const nextBtn = "flex size-10 shrink-0 items-center justify-center rounded-full bg-[var(--track)] text-text-2 transition-colors hover:text-text";
  const stepping = (playing || playAt >= 0) && canPlay;
  const previous = stepping && (
    <button type="button" onClick={() => (setPlaying(false), stepTo(playAt - 1))} aria-label="Previous" className={nextBtn}>
      <ChevronLeft className="size-4" strokeWidth={2} aria-hidden />
    </button>
  );
  const following = stepping && (
    <button type="button" onClick={() => (setPlaying(false), stepTo(playAt + 1))} aria-label="Next" className={nextBtn}>
      <ChevronRight className="size-4" strokeWidth={2} aria-hidden />
    </button>
  );

  const prompt = quiz && (
    <div
      className={cn("flex gap-3 rounded-2xl px-4 py-3 text-text", beside ? "flex-col" : "mb-3 items-center", quizDone && firstTry === quiz.order.length ? "bg-good-soft" : "bg-[var(--track)]")}
      role="status"
      aria-live="polite"
    >
      {quizDone ? (
        <>
          <Glyph name={firstTry === quiz.order.length ? "star" : "check"} size={34} />
          <div className="min-w-0 flex-1">
            <div className="ui text-[0.9375rem] font-semibold text-text">
              {firstTry} of {quiz.order.length} first try
            </div>
            <div className="ui text-[0.875rem] text-text-2">{firstTry === quiz.order.length ? "You know this one." : "Try again until every one is first try."}</div>
          </div>
          <button type="button" onClick={startQuiz} className="h-10 shrink-0 self-start rounded-full bg-primary px-5 text-[0.875rem] font-medium text-on-primary">
            Again
          </button>
        </>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <div className={cn("text-[0.875rem]", quiz.wrong !== null ? "font-medium text-bad" : "text-text-2")}>
              {quiz.wrong !== null ? `Not that one${entries[quiz.wrong]?.label ? `, that's ${entries[quiz.wrong].label}` : ""}. Try again.` : shown === "picture" ? "Tap it in the picture" : "Tap where it goes"}
            </div>
            <div className="serif text-[1.375rem] leading-tight text-text" data-quiz-target={quizTarget?.label}>
              {quizTarget?.label}
            </div>
          </div>
          <div className="shrink-0 text-[0.875rem] tabular-nums text-text-2">
            {quiz.at + 1} of {quiz.order.length}
          </div>
        </>
      )}
    </div>
  );

  const caption = definitionLine(d.caption)
    ? kind === "cycle"
      ? "Each step leads to the next, and the last leads back to the first."
      : kind === "cause_effect"
        ? "Follow the arrows: each shows how one idea leads to the next."
        : ""
    : d.caption;
  const summary = bare ? "" : shown === "picture" && sketch && !fit && !plate ? sketch.caption || caption : caption;
  const tappable = (entries.length > 0 || !!edge) && !(shown === "diagram" && kind === "trend" && !trendExamples(d, items).length);
  const saying = !!edge || !!sel;
  const meaning = sel && (stripLabel(sel.label, sel.detail) || "One of the ideas in this topic.");

  /* One place for words: the summary, until something is tapped. */
  const words =
    quiz || (bare && !saying) || !(tappable || summary) ? null : (
      <div
        className={cn("px-1", beside ? "min-h-29 px-2" : compact || saying ? "mt-3 flex min-h-11 items-center gap-3" : "mt-3 min-h-11 content-center")}
        aria-live="polite"
        data-detail={tappable ? "" : undefined}
      >
        {edge ? (
          <div className="min-w-0 flex-1">
            <div className="ui text-[0.9375rem] font-semibold leading-snug text-text">
              {entries[edge.from]?.label} <span className="font-normal text-text-2">{edge.label || "leads to"}</span> {entries[edge.to]?.label}
            </div>
            <div className="mt-0.5 text-[0.875rem] leading-snug text-text-2">{edge.why || "Explain this connection in your own words to make it yours."}</div>
          </div>
        ) : sel ? (
          <>
            {!beside && previous}
            {!beside && !narrow && <EntryArt entry={sel} size={42} className="shrink-0" />}
            <div className="min-w-0 flex-1">
              <div className={cn("flex items-center gap-2", beside && stepping && "mb-1")}>
                <div className="ui flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 text-[0.9375rem] font-semibold leading-snug text-text">
                  {sel.symbol && <span className="font-display italic">{sel.symbol}</span>}
                  <span>{sel.label}</span>
                  {canPlay && playAt >= 0 && (
                    <span className="text-[0.8125rem] font-normal tabular-nums text-muted">
                      {playAt + 1}/{order.length}
                    </span>
                  )}
                </div>
                {beside && previous}
                {beside && following}
              </div>
              <div className="text-[0.875rem] leading-snug text-text-2">
                {meaning}
                {sel.extra && " Not in your notes."}
              </div>
            </div>
            {!beside && following}
          </>
        ) : (
          <p className={cn("leading-snug text-text-2", beside ? "text-[0.9375rem]" : "text-[0.875rem] sm:text-[0.9375rem]")}>
            {summary && <span className={cn("text-text", (beside || narrow) && "block")}>{summary} </span>}
            {tappable && !(summary && narrow && shown === "picture") && <span className={cn((beside || narrow) && "block", beside && summary && "mt-1")}>Tap any part to see what it means.</span>}
          </p>
        )}
      </div>
    );

  // A list under the drawing starts open when the whole page still fits with it open.
  const openIf = (taken: number) => (rows: number) =>
    compact || !windowHeight ? rows <= 4 : !narrow && height + taken + 48 + Math.ceil(rows / 2) * 66 <= room + under * 16 - (figWidth < ASIDE_FROM ? 190 : 64);
  const only = shown === "diagram" && kind === "trend" ? trendExamples(d, items).map((it) => items.indexOf(it)) : undefined;
  const listTitle =
    shown === "picture"
      ? pictureIs === "scene" || pictureIs === "plate"
        ? "In the picture"
        : "What the picture shows"
      : kind === "trend"
        ? "Examples"
        : kind === "formula"
          ? "What each symbol means"
          : kind === "process" || kind === "cycle"
            ? "Step by step"
            : "What each one is";
  const numbered = shown === "picture" ? (pictureIs === "scene" || pictureIs === "plate") && narrow : kind === "process" || kind === "cycle";
  // A wide plate names its parts in its margins: a list would say it twice.
  const hasList = !compact && !bare && !quiz && (shown === "picture" ? pictureIs !== "none" && !(pictureIs === "plate" && !narrow) : !only || only.length > 0);
  const lists = !hasList ? null : beside || (shown === "picture" && narrow) ? (
    <Legend title={listTitle} numbered={numbered} only={only} flow={!beside} />
  ) : (
    <>
      {shown === "diagram" && kind === "cause_effect" && <Connections edges={edges} picked={pickedEdge} onPick={pickEdge} open={openIf(48)} />}
      <KeyList title={listTitle} numbered={numbered} only={only} open={openIf(shown === "diagram" && kind === "cause_effect" ? 48 + Math.ceil(edges.length / 2) * 66 : 0)} />
    </>
  );

  const drawing = (
    <div className={cn("min-w-0 self-start", shown === "diagram" && "diagram-canvas")}>
    <div ref={boxRef} className="min-w-0">
      {shown === "picture" ? (
        pictureIs === "plate" && plate ? (
          <div>
            <PlateView
              fit={plate}
              width={width}
              // A plate has no list under it when wide, so it may take most of the window.
              maxHeight={narrow ? Math.min(room === Infinity ? 520 : room, 520) : Math.min(720, Math.max(room === Infinity ? 560 : room, windowHeight - 240))}
              narrow={narrow}
              selected={selected}
              onSelect={select}
              quiz={quiz ? { found: quiz.found, wrong: quiz.wrong } : null}
              lit={quiz ? [] : lit}
            />
            {plate.plate.credit && <p className="mt-1.5 px-1 text-right text-[0.6875rem] text-muted">{plate.plate.art ? plate.plate.credit : `Art: ${plate.plate.credit}`}</p>}
          </div>
        ) : pictureIs === "scene" && fit ? (
          // The names on the picture keep their size when it is drawn small.
          <div className={cn("mx-auto", !narrow && width < 720 && "[&_.art-spot>rect+text]:text-[16px]")} style={{ maxWidth: artWidth }}>
            <PictureFrame label={fit.scene.title}>
              {fit.scene.art((id) => fit.used.has(id))}
              {lit.length > 0 && !quiz && <PictureLink from={fit.entries[lit[0]].part} to={fit.entries[lit[1]].part} />}
              <Spots
                spots={fit.entries.map((e) => ({ x: e.part.x, y: e.part.y, lx: e.part.lx, ly: e.part.ly, label: e.label }))}
                narrow={narrow}
                selected={selected}
                onSelect={select}
                quiz={quiz ? { found: quiz.found, wrong: quiz.wrong } : null}
              />
            </PictureFrame>
          </div>
        ) : sketch ? (
          <div className="mx-auto" style={{ maxWidth: artWidth }}>
            <SketchView sketch={sketch} selected={selected} onSelect={select} />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 px-5 py-9 text-center">
            <Glyph name="art" size={68} />
            <p className="ui max-w-xs text-[0.9375rem] font-semibold text-text">No ready-made picture for this topic yet.</p>
            {onSketch && (
              <button
                type="button"
                onClick={onSketch}
                disabled={sketching}
                className="mt-1 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-[0.9375rem] font-medium text-on-primary disabled:opacity-60"
              >
                <Sparkles className="size-3.5" aria-hidden />
                {sketching ? "Drawing…" : "Draw it for me"}
              </button>
            )}
          </div>
        )
      ) : width === 0 ? null : (
        <>
          {kind === "process" && <Steps width={width} />}
          {kind === "cycle" && <Cycle width={width} />}
          {kind === "cause_effect" && <Layered edges={edges} width={width} pickedEdge={pickedEdge ?? (litEdge >= 0 ? litEdge : null)} onEdge={pickEdge} />}
          {kind === "hierarchy" && <Tree edges={edges} width={width} />}
          {kind === "compare" && <Venn d={d} />}
          {kind === "timeline" && <Timeline d={d} width={width} />}
          {kind === "trend" && <Trend d={d} items={items} />}
          {kind === "balance" && <Balance d={d} />}
          {kind === "graph" && <Graph d={d} />}
          {kind === "formula" && <Formula d={d} />}
        </>
      )}
    </div>
    </div>
  );

  return (
    <figure ref={figRef} className={cn("diagram", className)} aria-label={`${shown === "picture" ? "Picture" : `${KIND_LABEL[kind]} diagram`}: ${d.title}`} data-kind={kind} data-view={shown}>
      {titled && (
        <div className="mb-3 flex items-baseline gap-3">
          <div className="min-w-0 flex-1">
            {(compact || key(label) !== key(d.title)) && <div className="text-[0.8125rem] text-text-2">{label}</div>}
            {!compact && <div className="font-display text-xl font-medium leading-tight">{d.title}</div>}
          </div>
          {onRedraw && (
            <button type="button" onClick={onRedraw} className="ui flex items-center gap-1 text-[0.8125rem] font-semibold text-text-2 hover:text-text">
              <RefreshCw className="size-3.5" aria-hidden /> Redraw
            </button>
          )}
        </div>
      )}

      {/* Name, view and mode in one row; two on a phone */}
      {!compact && (
        <div className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-2.5">
          {(heading || tools) && (
            <div className={cn("items-center gap-3", figWidth >= ASIDE_FROM ? "contents" : "flex w-full")}>
              <div className="min-w-0 flex-1">{heading}</div>
              <div className={cn("shrink-0", figWidth >= ASIDE_FROM && "order-last")}>{tools}</div>
            </div>
          )}
          {(hasPicture || onSketch) && (
            <div role="tablist" aria-label="View" className="mr-1 flex gap-5">
              {(
                [
                  ["picture", "Picture"],
                  ["diagram", "Diagram"],
                ] as const
              ).map(([v, text]) => {
                const active = shown === v;
                return (
                  <button
                    key={v}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => switchTo(v)}
                    className={cn(
                      "relative flex h-10 items-center text-[0.9375rem] transition-colors after:absolute after:inset-x-0 after:bottom-0.5 after:h-0.5 after:rounded-full after:transition-opacity",
                      active ? "font-medium text-text after:bg-text after:opacity-100" : "text-text-2 after:opacity-0 hover:text-text",
                    )}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          )}
          <div className={cn("flex shrink-0 gap-2", !((heading || tools) && figWidth >= ASIDE_FROM) && "ml-auto")}>
            {canPlay && !quiz && (
              <button type="button" onClick={() => (playing ? setPlaying(false) : startPlay())} aria-pressed={playing} className={cn(toolBtn, playing ? "bg-primary text-on-primary" : toolOff)}>
                {playing ? <Pause className="size-3.5 fill-current" aria-hidden /> : <Play className="size-3.5 fill-current" aria-hidden />}
                <span className={smallFig && (hasPicture || !!onSketch) ? "sr-only" : undefined}>{playing ? "Pause" : "Play"}</span>
              </button>
            )}
            {canQuiz && (
              <button
                type="button"
                onClick={() => (quiz ? setQuiz(null) : startQuiz())}
                aria-pressed={!!quiz}
                // A pop quiz waits while the diagram test runs.
                data-studying={quiz ? "" : undefined}
                aria-label={quiz ? (smallFig ? "Stop" : "Stop test") : smallFig ? "Test" : "Test me"}
                className={cn(toolBtn, quiz ? "bg-primary text-on-primary" : toolOff)}
              >
                {quiz && <X className="size-3.5" strokeWidth={2.25} aria-hidden />}
                {quiz ? "Stop test" : smallFig ? "Test" : "Test me"}
              </button>
            )}
          </div>
        </div>
      )}

      <DCtx.Provider value={ctx}>
        {/* The quiz prompt sits above the picture so the target is read first; with a column beside it, at the top of that. */}
        {!beside && prompt}
        <div className={beside ? "grid grid-cols-[minmax(0,1fr)_15.5rem] gap-5" : undefined}>
          {drawing}
          {beside ? (
            <div className="min-w-0">
              {prompt}
              {words}
              {lists}
            </div>
          ) : (
            <>
              {words}
              {lists && <div className="mt-1 last:-mb-1">{lists}</div>}
            </>
          )}
        </div>
      </DCtx.Provider>

      {/* Screen readers get the relationships as text. */}
      {edges.length > 0 && (
        <ul className="sr-only">
          {edges.map((e, i) => (
            <li key={i}>
              {items[e.from].label} {e.label || "contains"} {items[e.to].label}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
