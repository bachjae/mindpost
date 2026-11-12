"use client";
// Draws diagrams from a small set of templates, as ink line drawings. The AI only fills in data; layout is ours.
// Mobile-first: every template reads top to bottom on a phone, each idea has a drawing and its explanation
// printed next to it, and every arrow says why.
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, CornerDownRight, RefreshCw } from "lucide-react";
import type { Diagram } from "@/lib/types";
import { KIND_LABEL } from "@/lib/diagram";
import { cn } from "@/lib/util";
import { IdeaIcon } from "./icons";
export { KIND_LABEL };

type Item = Diagram["items"][number];
type Pick = { selected: number | null; onSelect: (i: number) => void };

/** "Equity: the owner's claim" -> "the owner's claim" (the label is already shown in bold). */
function stripLabel(label: string, detail: string): string {
  const d = (detail ?? "").trim();
  const out = d.toLowerCase().startsWith(`${label.toLowerCase()}:`) ? d.slice(label.length + 1).trim() : d;
  return out.toLowerCase() === label.toLowerCase() ? "" : out.charAt(0).toUpperCase() + out.slice(1);
}

/** An idea as a small tile: drawing on top, name underneath. Used where position carries the meaning. */
function Tile({ item, index, selected, onSelect, className, badge }: { item: Item; index: number; className?: string; badge?: React.ReactNode } & Pick) {
  return (
    <button
      type="button"
      data-node={item.label}
      aria-pressed={selected === index}
      onClick={() => onSelect(index)}
      className={cn(
        "diagram-node relative flex flex-col items-center gap-1 rounded-xl border-[1.5px] border-ink bg-surface px-1.5 py-2 text-center transition-colors",
        "aria-pressed:bg-ink aria-pressed:text-on-primary",
        className,
      )}
    >
      {badge !== undefined && <span className="ui absolute -left-2 -top-2 flex size-5 items-center justify-center rounded-full bg-ink text-[0.625rem] font-bold text-on-primary">{badge}</span>}
      <IdeaIcon item={item} className="size-6 shrink-0 sm:size-7" />
      <span className="ui line-clamp-2 w-full hyphens-auto break-words text-[0.6875rem] font-semibold leading-tight sm:text-[0.75rem]">{item.label}</span>
    </button>
  );
}

/** An idea as a full row: drawing, name and its one-sentence explanation. Used where there's room to read. */
function Row({ item, index, selected, onSelect, badge, when, className, asNode }: { item: Item; index: number; badge?: React.ReactNode; when?: string; className?: string; asNode?: boolean } & Pick) {
  const detail = stripLabel(item.label, item.detail);
  return (
    <button
      type="button"
      {...(asNode ? { "data-node": item.label } : { "data-row": item.label })}
      aria-pressed={selected === index}
      onClick={() => onSelect(index)}
      className={cn("flex w-full items-start gap-3 rounded-xl p-2 text-left transition-colors aria-pressed:bg-surface-2", className)}
    >
      <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border-[1.5px] border-ink bg-surface">
        <IdeaIcon item={item} className="size-5.5" />
        {badge !== undefined && <span className="ui absolute -left-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-ink text-[0.625rem] font-bold text-on-primary">{badge}</span>}
      </span>
      <span className="min-w-0 flex-1 pt-0.5">
        {when && <span className="label block !text-text">{when}</span>}
        <span className="ui block text-[0.9375rem] font-semibold leading-snug">{item.label}</span>
        {detail && <span className="mt-0.5 block text-[0.875rem] leading-snug text-text-2">{detail}</span>}
        {item.value && <span className="ui mt-1 inline-block rounded-md border border-ink px-1.5 text-[0.75rem] font-semibold tabular-nums">{item.value}</span>}
      </span>
    </button>
  );
}

/** Every idea in the picture with its explanation, so nothing is just a word. */
function Key({ items, selected, onSelect, title = "What each one is" }: { items: Item[]; title?: string } & Pick) {
  return (
    <div className="mt-5 border-t border-border pt-3">
      <div className="label mb-1">{title}</div>
      <div className="grid gap-x-4 sm:grid-cols-2">
        {items.map((it, i) => (
          <Row key={it.label} item={it} index={i} selected={selected} onSelect={onSelect} />
        ))}
      </div>
    </div>
  );
}

// ---------- layered graphs (cause and effect) with measured connectors ----------

interface Edge {
  from: string;
  to: string;
  label: string;
  why?: string;
}

function layers(items: Item[], edges: Edge[]): string[][] {
  const names = items.map((i) => i.label);
  const incoming = new Map(names.map((n) => [n, 0]));
  for (const e of edges) incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
  const level = new Map<string, number>();
  const queue = names.filter((n) => !incoming.get(n));
  if (!queue.length && names.length) queue.push(names[0]);
  for (const n of queue) level.set(n, 0);
  // Longest-path layering, capped so cycles can't loop forever.
  for (let guard = 0; guard < names.length * names.length && queue.length; guard++) {
    const n = queue.shift()!;
    for (const e of edges.filter((x) => x.from === n)) {
      const next = (level.get(n) ?? 0) + 1;
      if (next > (level.get(e.to) ?? -1) && next < names.length) {
        level.set(e.to, next);
        queue.push(e.to);
      }
    }
  }
  for (const n of names) if (!level.has(n)) level.set(n, 0);
  // A starting idea sits right before what it points at, so its arrow doesn't cross other columns.
  for (const n of names) {
    if (incoming.get(n)) continue;
    const targets = edges.filter((e) => e.from === n && e.to !== n).map((e) => level.get(e.to) ?? 0);
    if (targets.length) level.set(n, Math.max(0, Math.min(...targets) - 1));
  }
  const out: string[][] = [];
  for (const n of names) {
    const l = level.get(n)!;
    (out[l] ??= []).push(n);
  }
  return out.filter(Boolean);
}

/** Width of an element, kept up to date. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function Layered({
  items,
  edges,
  vertical,
  selected,
  onSelect,
}: {
  items: Item[];
  edges: Edge[];
  vertical: boolean;
  selected: number | null;
  onSelect: (i: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const arrowId = `dg${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [paths, setPaths] = useState<{ d: string; lx: number; ly: number; label: string; key: string }[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const rows = useMemo(() => layers(items, edges), [items, edges]);
  const index = (label: string) => items.findIndex((i) => i.label === label);

  const measure = useCallback(() => {
    const el = box.current;
    if (!el) return;
    const base = el.getBoundingClientRect();
    const rect = (label: string) => {
      const n = el.querySelector<HTMLElement>(`[data-node="${CSS.escape(label)}"]`);
      return n?.getBoundingClientRect();
    };
    const next = edges.flatMap((e, k) => {
      const a = rect(e.from);
      const b = rect(e.to);
      if (!a || !b) return [];
      let x1: number, y1: number, x2: number, y2: number, d: string;
      let c1: [number, number], c2: [number, number];
      if (vertical) {
        x1 = a.left + a.width / 2 - base.left;
        y1 = a.bottom - base.top;
        x2 = b.left + b.width / 2 - base.left;
        y2 = b.top - base.top - 6;
        const my = (y1 + y2) / 2;
        c1 = [x1, my];
        c2 = [x2, my];
        d = `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
      } else {
        x1 = a.right - base.left;
        y1 = a.top + a.height / 2 - base.top;
        x2 = b.left - base.left - 6;
        y2 = b.top + b.height / 2 - base.top;
        const mx = (x1 + x2) / 2;
        c1 = [mx, y1];
        c2 = [mx, y2];
        d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
      }
      // Label 40% along the curve: arrows that meet at one box start apart, so their labels don't stack.
      const t = 0.4;
      const bez = (p0: number, p1: number, p2: number, p3: number) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;
      return [{ d, lx: bez(x1, c1[0], c2[0], x2), ly: bez(y1, c1[1], c2[1], y2), label: e.label, key: `${k}` }];
    });
    setSize({ w: base.width, h: base.height });
    setPaths(next);
  }, [edges, vertical]);

  useLayoutEffect(() => {
    measure();
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, rows]);

  return (
    <div ref={box} className="relative">
      <svg className="pointer-events-none absolute inset-0 overflow-visible" width={size.w} height={size.h} aria-hidden>
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--diagram-line)" />
          </marker>
        </defs>
        {paths.map((p) => (
          <path key={p.key} d={p.d} fill="none" stroke="var(--diagram-line)" strokeWidth={1.1} markerEnd={`url(#${arrowId})`} />
        ))}
      </svg>
      {paths.map((p) =>
        p.label ? (
          <span
            key={`l${p.key}`}
            aria-hidden
            className="ui pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap bg-surface px-1.5 text-[0.6875rem] italic text-text-2"
            style={{ left: p.lx, top: p.ly }}
          >
            {p.label}
          </span>
        ) : null,
      )}
      <div className={cn("relative flex", vertical ? "flex-col gap-14" : "flex-row items-stretch gap-24")}>
        {rows.map((row, r) => (
          <div key={r} className={cn("flex flex-1", vertical ? "flex-row flex-wrap justify-center gap-2.5" : "flex-col justify-center gap-4")}>
            {row.map((label) => {
              const i = index(label);
              return <Tile key={label} item={items[i]} index={i} selected={selected} onSelect={onSelect} className={vertical ? "w-[5.75rem] sm:w-28" : "w-full"} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}


/** Each arrow written out: from, verb, to, and the reason it holds. */
function Connections({ items, edges }: { items: Item[]; edges: Edge[] }) {
  const find = (label: string) => items.find((i) => i.label === label);
  if (!edges.length) return null;
  return (
    <div className="mt-5 border-t border-border pt-3">
      <div className="label mb-2">How they connect</div>
      <ol className="space-y-3">
        {edges.map((e, k) => {
          const a = find(e.from);
          const b = find(e.to);
          if (!a || !b) return null;
          return (
            <li key={k} className="rounded-xl border border-border bg-surface p-3">
              <div className="ui flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.875rem] font-semibold">
                <IdeaIcon item={a} className="size-4.5" />
                {a.label}
                <span className="font-normal italic text-text-2">{e.label || "leads to"}</span>
                <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
                <IdeaIcon item={b} className="size-4.5" />
                {b.label}
              </div>
              {e.why && <p className="mt-1.5 text-[0.875rem] leading-snug text-text-2">{e.why}</p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------- parts and types: an indented tree ----------

function Tree({ items, edges, selected, onSelect }: { items: Item[]; edges: Edge[] } & Pick) {
  const children = (label: string) => edges.filter((e) => e.from === label).map((e) => e.to);
  const roots = items.filter((i) => !edges.some((e) => e.to === i.label)).map((i) => i.label);
  const seen = new Set<string>();
  const render = (label: string, depth: number): React.ReactNode => {
    if (seen.has(label) || depth > 6) return null;
    seen.add(label);
    const i = items.findIndex((x) => x.label === label);
    if (i < 0) return null;
    const kids = children(label);
    return (
      <li key={label}>
        <Row asNode item={items[i]} index={i} selected={selected} onSelect={onSelect} className={depth === 0 ? "bg-surface-2" : undefined} />
        {kids.length > 0 && <ul className="ml-[1.375rem] mt-1 space-y-1 border-l-[1.5px] border-ink pl-3 sm:ml-7 sm:pl-5">{kids.map((k) => render(k, depth + 1))}</ul>}
      </li>
    );
  };
  return <ul className="space-y-1">{(roots.length ? roots : [items[0].label]).map((r) => render(r, 0))}</ul>;
}

// ---------- cycle: a ring of drawings, then the steps written out ----------

function Cycle({ items, selected, onSelect }: { items: Item[] } & Pick) {
  const n = items.length;
  const arrowId = `cy${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const R = n > 6 ? 39 : 37; // % of the box
  const angle = (i: number) => (i / n) * 2 * Math.PI - Math.PI / 2;
  const pt = (a: number, r = R) => ({ x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) });
  const gap = Math.min(0.42, Math.PI / n / 1.35); // leave room for the tiles
  return (
    <>
      <div className="relative mx-auto aspect-square w-full max-w-[24rem]">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
          <defs>
            <marker id={arrowId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" fill="var(--ink)" />
            </marker>
          </defs>
          {items.map((_, i) => {
            const p1 = pt(angle(i) + gap);
            const p2 = pt(angle(i + 1) - gap);
            return <path key={i} d={`M${p1.x},${p1.y} A${R},${R} 0 0 1 ${p2.x},${p2.y}`} fill="none" stroke="var(--ink)" strokeWidth={0.5} markerEnd={`url(#${arrowId})`} />;
          })}
        </svg>
        <span aria-hidden className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-muted">
          <RefreshCw className="size-6" strokeWidth={1.25} />
          <span className="label">repeats</span>
        </span>
        {items.map((it, i) => {
          const p = pt(angle(i));
          return (
            <div key={it.label} className={cn("absolute -translate-x-1/2 -translate-y-1/2", n > 6 ? "w-[23%] [&_span.ui]:text-[0.5625rem]" : "w-[26%]")} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              <Tile item={it} index={i} selected={selected} onSelect={onSelect} badge={i + 1} className="w-full" />
            </div>
          );
        })}
      </div>
      <Key items={items} selected={selected} onSelect={onSelect} title="Step by step" />
    </>
  );
}

// ---------- process: numbered steps down the page ----------

function Process({ items, selected, onSelect }: { items: Item[] } & Pick) {
  return (
    <ol>
      {items.map((it, i) => (
        <li key={it.label} className="relative">
          {i < items.length - 1 && <span aria-hidden className="absolute bottom-[-0.5rem] left-[1.8125rem] top-[3.5rem] border-l-[1.5px] border-ink" />}
          <Row asNode item={it} index={i} selected={selected} onSelect={onSelect} badge={i + 1} />
          {i < items.length - 1 && <ArrowDown aria-hidden className="relative z-10 ml-[1.3125rem] size-4 bg-surface" strokeWidth={1.5} />}
        </li>
      ))}
    </ol>
  );
}

// ---------- compare: two columns, shared traits across both ----------

function Compare({ d, selected, onSelect }: { d: Diagram } & Pick) {
  const col = (side: Item["side"]) => d.items.map((it, i) => ({ it, i })).filter(({ it }) => it.side === side);
  const both = col("both");
  const cell = ({ it, i }: { it: Item; i: number }) => {
    const detail = stripLabel(it.label, it.detail);
    return (
      <li key={it.label}>
        <button type="button" data-node={it.label} aria-pressed={selected === i} onClick={() => onSelect(i)} className="flex w-full flex-col gap-1 p-2.5 text-left aria-pressed:bg-surface-2 sm:p-3">
          <span className="ui flex items-center gap-1.5 text-[0.8125rem] font-semibold leading-tight sm:text-[0.875rem]">
            <IdeaIcon item={it} className="size-4.5 shrink-0" />
            {it.label}
          </span>
          {detail && <span className="text-[0.8125rem] leading-snug text-text-2">{detail}</span>}
        </button>
      </li>
    );
  };
  return (
    <div className="overflow-hidden rounded-xl border-[1.5px] border-ink">
      <div className="grid grid-cols-2">
        {(["left", "right"] as const).map((side, k) => (
          <div key={side} className={cn(k === 1 && "border-l-[1.5px] border-ink")}>
            <div className="diagram-head px-2 py-2 text-center text-[0.8125rem] font-semibold">{(side === "left" ? d.sides.left : d.sides.right) || (side === "left" ? "A" : "B")}</div>
            <ul className="divide-y divide-border">
              {col(side).map(cell)}
              {!col(side).length && <li className="ui p-3 text-center text-[0.75rem] text-muted">Nothing here</li>}
            </ul>
          </div>
        ))}
      </div>
      {both.length > 0 && (
        <div className="border-t-[1.5px] border-ink">
          <div className="ui bg-surface-2 px-2 py-1.5 text-center text-[0.75rem] font-semibold uppercase tracking-wider">Both</div>
          <ul className="grid divide-y divide-border sm:grid-cols-2 sm:divide-y-0">{both.map(cell)}</ul>
        </div>
      )}
    </div>
  );
}

// ---------- timeline ----------

function Timeline({ items, selected, onSelect }: { items: Item[] } & Pick) {
  return (
    <ol className="relative ml-[1.8125rem] border-l-[1.5px] border-ink">
      {items.map((it, i) => (
        <li key={it.label} className="relative -ml-[1.8125rem] pb-2 last:pb-0">
          <Row asNode item={it} index={i} selected={selected} onSelect={onSelect} when={it.when} />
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

/** Examples that have a place in the grid. */
function trendCells(d: Diagram, items: Item[]): Item[] {
  return trendExamples(d, items).filter((i) => i.row > 0 && i.col > 0);
}

function Trend({ d, items, selected, onSelect }: { d: Diagram; items: Item[]; selected: number | null; onSelect: (i: number) => void }) {
  const [pickedTrend, setPicked] = useState(0);
  const trend = d.trends[Math.min(pickedTrend, d.trends.length - 1)];
  const placed = trendCells(d, items);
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
  return (
    <div className="space-y-3">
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
                "ui h-8 rounded-[3px] border px-3 text-[0.8125rem] font-medium transition-colors",
                i === pickedTrend ? "border-ink bg-ink text-on-primary" : "border-border-strong text-text-2 hover:border-ink hover:text-text",
              )}
            >
              {t.quantity}
            </button>
          ))}
        </div>
      )}
      <div className="mx-auto grid max-w-lg grid-cols-[auto_1fr] grid-rows-[auto_1fr] gap-2">
        <span />
        <div className="ui flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.75rem] text-text-2">
          <span className="flex items-center gap-1">
            {d.axes.x.replace(/[→↓]/g, "").trim() || "Across"} <ArrowRight className="size-4 shrink-0" aria-hidden />
          </span>
          {trend && trend.across !== "none" && <span className="border border-ink px-1.5 font-medium text-text">{trend.quantity} {trend.across}</span>}
        </div>
        <div className="ui flex flex-col items-center gap-1 text-[0.75rem] text-text-2 [writing-mode:vertical-rl]">
          <span className="flex items-center gap-1">
            {d.axes.y.replace(/[→↓]/g, "").trim() || "Down"} <ArrowRight className="size-4 shrink-0" aria-hidden />
          </span>
          {trend && trend.down !== "none" && <span className="border border-ink py-1.5 font-medium text-text">{trend.quantity} {trend.down}</span>}
        </div>
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} aria-hidden={!placed.length}>
          {Array.from({ length: rows * cols }, (_, k) => {
            const r = Math.floor(k / cols) + 1;
            const c = (k % cols) + 1;
            const it = placed.find((p) => p.row === r && p.col === c);
            const idx = it ? items.indexOf(it) : -1;
            const strength = level(r, c);
            return it ? (
              <button
                key={k}
                type="button"
                data-node={it.label}
                aria-pressed={selected === idx}
                onClick={() => onSelect(idx)}
                className={cn("ui flex aspect-square min-w-0 flex-col items-center justify-center border border-ink text-[0.6875rem] font-medium leading-tight sm:text-[0.8125rem]", selected === idx && "outline outline-2 outline-offset-1 outline-ink")}
                style={{ background: `color-mix(in srgb, var(--primary) ${Math.round(12 + strength * 70)}%, var(--surface))`, color: strength > 0.55 ? "var(--on-primary)" : "var(--text)" }}
              >
                <span className="max-w-full truncate px-0.5">{it.label}</span>
                {it.value && <span className="max-w-full truncate px-0.5 text-[0.5625rem] font-bold opacity-80 sm:text-[0.6875rem]">{it.value}</span>}
              </button>
            ) : (
              <span key={k} className="aspect-square" style={{ background: `color-mix(in srgb, var(--primary) ${Math.round(6 + strength * 62)}%, var(--surface))` }} />
            );
          })}
        </div>
      </div>
      {trend && (
        <p className="border-l-[2px] border-ink pl-3 text-[0.875rem] leading-snug" aria-live="polite">
          <b>{trend.quantity}</b> {word(trend.across)} {d.axes.x ? `${d.axes.x.replace(/[→↓]/g, "").trim().toLowerCase()}` : "across"} and {word(trend.down)}{" "}
          {d.axes.y ? d.axes.y.replace(/[→↓]/g, "").trim().toLowerCase() : "down"}. Darker = more.
          {trend.why && <span className="mt-1 block text-text-2">Why: {trend.why}</span>}
        </p>
      )}
      {!placed.length && trendExamples(d, items).length > 0 && (
        <div className="flex flex-wrap gap-2">
          {trendExamples(d, items).map((it) => (
            <Tile key={it.label} item={it} index={items.indexOf(it)} selected={selected} onSelect={onSelect} className="w-24" />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- balance (A = B + C, or a reaction) ----------

function Balance({ d, items, selected, onSelect }: { d: Diagram; items: Item[] } & Pick) {
  const side = (s: "left" | "right") => items.map((it, i) => ({ it, i })).filter(({ it }) => (it.side === "both" ? s === "left" : it.side === s));
  const relation = d.relation.trim() || "=";
  const group = (list: { it: Item; i: number }[]) => (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {list.map(({ it, i }, k) => (
        <div key={it.label} className="flex items-center gap-2">
          {k > 0 && <span className="text-xl font-semibold" aria-hidden>+</span>}
          <div className="flex flex-col items-center gap-1">
            <Tile item={it} index={i} selected={selected} onSelect={onSelect} className="w-24" />
            {it.value && <span className="ui text-[0.75rem] font-semibold tabular-nums">{it.value}</span>}
          </div>
        </div>
      ))}
    </div>
  );
  return (
    <>
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-center sm:gap-4">
        {group(side("left"))}
        <span className="flex size-10 shrink-0 items-center justify-center text-3xl font-semibold" aria-label={relation === "=" ? "equals" : "becomes"}>
          {relation}
        </span>
        {group(side("right"))}
      </div>
      <Key items={items} selected={selected} onSelect={onSelect} />
    </>
  );
}

// ---------- the diagram ----------

/** A whole diagram: the picture, what each part is, and how the parts connect. */
export function DiagramView({ diagram, compact = false, titled = true, onRedraw, className }: { diagram: Diagram; compact?: boolean; titled?: boolean; onRedraw?: () => void; className?: string }) {
  const [boxRef, width] = useWidth<HTMLDivElement>();
  const narrow = width > 0 && width < 560;
  const [selected, setSelected] = useState<number | null>(null);
  const items = useMemo(() => {
    const seen = new Set<string>();
    return diagram.items.filter((i) => i.label.trim() && !seen.has(i.label) && seen.add(i.label));
  }, [diagram.items]);
  const labels = useMemo(() => new Set(items.map((i) => i.label)), [items]);
  const edges = useMemo<Edge[]>(() => {
    if (diagram.kind === "hierarchy") return items.filter((i) => i.parent && labels.has(i.parent) && i.parent !== i.label).map((i) => ({ from: i.parent, to: i.label, label: "" }));
    return diagram.edges.filter((e) => labels.has(e.from) && labels.has(e.to) && e.from !== e.to);
  }, [diagram, items, labels]);
  const pick = (i: number) => setSelected((cur) => (cur === i ? null : i));
  // Cause/effect with no usable arrows reads better as a simple list of steps.
  const kind = diagram.kind === "cause_effect" && !edges.length ? "process" : diagram.kind === "trend" && !diagram.trends.length ? "process" : diagram.kind;
  const p = { selected, onSelect: pick };

  return (
    <figure className={cn("diagram", className)} aria-label={`${KIND_LABEL[kind]} diagram: ${diagram.title}`}>
      {titled && (
        <div className="mb-4 flex items-baseline gap-3">
          <div className="min-w-0 flex-1">
            <div className="label">{KIND_LABEL[kind]}</div>
            {!compact && <div className="font-display text-xl font-bold leading-tight">{diagram.title}</div>}
          </div>
          {onRedraw && (
            <button type="button" onClick={onRedraw} className="ui flex items-center gap-1 text-[0.8125rem] font-medium text-text-2 hover:text-text">
              <RefreshCw className="size-3.5" aria-hidden /> Redraw
            </button>
          )}
        </div>
      )}
      <div ref={boxRef}>
        {kind === "process" && <Process items={items} {...p} />}
        {kind === "cycle" && <Cycle items={items} {...p} />}
        {kind === "cause_effect" && (
          <>
            <div className="px-1 py-2">
              <Layered items={items} edges={edges} vertical={narrow} {...p} />
            </div>
            {!compact && <Connections items={items} edges={edges} />}
            <Key items={items} {...p} />
          </>
        )}
        {kind === "hierarchy" && <Tree items={items} edges={edges} {...p} />}
        {kind === "compare" && <Compare d={{ ...diagram, items }} {...p} />}
        {kind === "timeline" && <Timeline items={items} {...p} />}
        {kind === "trend" && (
          <>
            <Trend d={diagram} items={items} {...p} />
            {trendExamples(diagram, items).length > 0 && <Key items={trendExamples(diagram, items)} selected={null} onSelect={() => {}} title="Examples" />}
          </>
        )}
        {kind === "balance" && <Balance d={diagram} items={items} {...p} />}
      </div>
      {diagram.caption && (
        <figcaption className="mt-4 flex gap-2 text-[0.9375rem] leading-snug">
          <CornerDownRight className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden />
          <span>{diagram.caption}</span>
        </figcaption>
      )}
      {/* Screen readers get the relationships as text. */}
      {edges.length > 0 && (
        <ul className="sr-only">
          {edges.map((e, i) => (
            <li key={i}>
              {e.from} {e.label || "contains"} {e.to}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
