"use client";
// Draws diagrams from a small set of templates, as ink line drawings. The AI only fills in data; layout is ours,
// so even a small local model produces a clean picture.
import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowRight, RefreshCw } from "lucide-react";
import type { Diagram } from "@/lib/types";
import { cn } from "@/lib/util";

type Item = Diagram["items"][number];

import { KIND_LABEL } from "@/lib/diagram";
export { KIND_LABEL };

function Node({
  item,
  index,
  selected,
  onSelect,
  number,
  className,
  compact,
}: {
  item: Item;
  index: number;
  selected: boolean;
  onSelect: (i: number) => void;
  number?: number;
  className?: string;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      data-node={item.label}
      aria-pressed={selected}
      onClick={() => onSelect(index)}
      className={cn(
        "diagram-node relative rounded-[2px] text-center font-medium leading-tight transition-colors",
        compact ? "px-2 py-1.5 text-[0.75rem] sm:text-[0.8125rem]" : "px-3 py-2 text-[0.8125rem] sm:text-[0.875rem]",
        className,
      )}
    >
      {number !== undefined && (
        <span className="mb-0.5 block text-[0.625rem] font-medium uppercase tracking-[0.08em] opacity-60">Step {number}</span>
      )}
      {item.label}
    </button>
  );
}

// ---------- layered graphs (cause and effect, hierarchy) with measured connectors ----------

interface Edge {
  from: string;
  to: string;
  label: string;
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

/** Narrow screens: each arrow as its own row, "A → verb → B". Always readable. */
function Pairs({ items, edges, selected, onSelect }: { items: Item[]; edges: Edge[]; selected: number | null; onSelect: (i: number) => void }) {
  const index = (label: string) => items.findIndex((i) => i.label === label);
  const loose = items.map((it, i) => ({ it, i })).filter(({ it }) => !edges.some((e) => e.from === it.label || e.to === it.label));
  return (
    <ol className="flex flex-col gap-2.5">
      {edges.map((e, k) => {
        const a = index(e.from);
        const b = index(e.to);
        return (
          <li key={k} className="flex flex-col items-center gap-1 border-b border-border pb-2.5 last:border-0">
            <Node item={items[a]} index={a} selected={selected === a} onSelect={onSelect} compact className="w-full" />
            <span className="ui flex items-center gap-1 text-[0.75rem] italic text-text-2">
              <ArrowDown className="size-4 text-[var(--diagram-line)]" aria-hidden /> {e.label || "leads to"}
            </span>
            <Node item={items[b]} index={b} selected={selected === b} onSelect={onSelect} compact className="w-full" />
          </li>
        );
      })}
      {loose.map(({ it, i }) => (
        <li key={`loose-${it.label}`}>
          <Node item={it} index={i} selected={selected === i} onSelect={onSelect} compact className="w-full" />
        </li>
      ))}
    </ol>
  );
}

/** Narrow screens: hierarchy as an indented tree. */
function Tree({ items, edges, selected, onSelect }: { items: Item[]; edges: Edge[]; selected: number | null; onSelect: (i: number) => void }) {
  const children = (label: string) => edges.filter((e) => e.from === label).map((e) => e.to);
  const roots = items.filter((i) => !edges.some((e) => e.to === i.label)).map((i) => i.label);
  const seen = new Set<string>();
  const render = (label: string, depth: number): React.ReactNode => {
    if (seen.has(label) || depth > 6) return null;
    seen.add(label);
    const i = items.findIndex((x) => x.label === label);
    const kids = children(label);
    return (
      <li key={label}>
        <Node item={items[i]} index={i} selected={selected === i} onSelect={onSelect} compact className="w-full text-left" />
        {kids.length > 0 && <ul className="ml-4 mt-2 flex flex-col gap-2 border-l border-ink pl-3">{kids.map((k) => render(k, depth + 1))}</ul>}
      </li>
    );
  };
  return <ul className="flex flex-col gap-2">{(roots.length ? roots : [items[0].label]).map((r) => render(r, 0))}</ul>;
}

function Layered({
  items,
  edges,
  vertical,
  selected,
  onSelect,
  compact,
}: {
  items: Item[];
  edges: Edge[];
  vertical: boolean;
  selected: number | null;
  onSelect: (i: number) => void;
  compact?: boolean;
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
      <div className={cn("relative flex", vertical ? "flex-col gap-12" : "flex-row items-stretch gap-28")}>
        {rows.map((row, r) => (
          <div key={r} className={cn("flex flex-1", vertical ? "flex-row flex-wrap justify-center gap-3" : "flex-col justify-center gap-4")}>
            {row.map((label) => {
              const i = index(label);
              return <Node key={label} item={items[i]} index={i} selected={selected === i} onSelect={onSelect} compact={compact} className={vertical ? "min-w-24 max-w-44" : "w-full"} />;
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- cycle ----------

function Cycle({ items, selected, onSelect, compact }: { items: Item[]; selected: number | null; onSelect: (i: number) => void; compact?: boolean }) {
  const n = items.length;
  const arrowId = `cy${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const R = n > 6 ? 35 : 34; // % of the box; boxes are 28% wide, so they stay inside
  const angle = (i: number) => (i / n) * 2 * Math.PI - Math.PI / 2;
  const pt = (a: number, r = R) => ({ x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) });
  const gap = Math.min(0.35, Math.PI / n / 1.6); // leave room for the node boxes
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[28.75rem] [&_.diagram-node]:break-words [&_.diagram-node]:hyphens-auto">
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
        <defs>
          <marker id={arrowId} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="8" markerHeight="8" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" fill="var(--diagram-line)" />
          </marker>
        </defs>
        {items.map((_, i) => {
          const a1 = angle(i) + gap;
          const a2 = angle(i + 1) - gap;
          const p1 = pt(a1);
          const p2 = pt(a2);
          return <path key={i} d={`M${p1.x},${p1.y} A${R},${R} 0 0 1 ${p2.x},${p2.y}`} fill="none" stroke="var(--diagram-line)" strokeWidth={0.35} markerEnd={`url(#${arrowId})`} />;
        })}
      </svg>
      <span aria-hidden className="label absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">repeats</span>
      {items.map((it, i) => {
        const p = pt(angle(i));
        return (
          <div key={it.label} className="absolute w-[28%] -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
            <Node item={it} index={i} selected={selected === i} onSelect={onSelect} compact={compact || n > 6} className="w-full" />
          </div>
        );
      })}
    </div>
  );
}

// ---------- process ----------

function Process({ items, selected, onSelect, compact }: { items: Item[]; selected: number | null; onSelect: (i: number) => void; compact?: boolean }) {
  if (compact) {
    return (
      <ol className="flex flex-col items-stretch gap-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-center sm:gap-2">
        {items.map((it, i) => (
          <li key={it.label} className="flex flex-col items-center gap-1 sm:flex-row sm:gap-2">
            <Node item={it} index={i} number={i + 1} selected={selected === i} onSelect={onSelect} compact className="w-full sm:w-32" />
            {i < items.length - 1 && (
              <>
                <ArrowDown className="size-4 sm:hidden" strokeWidth={1.25} aria-hidden />
                <ArrowRight className="hidden size-4 sm:block" strokeWidth={1.25} aria-hidden />
              </>
            )}
          </li>
        ))}
      </ol>
    );
  }
  // Full size: a numbered column, each step with its one-line explanation, joined by a rule.
  return (
    <ol className="mx-auto max-w-xl">
      {items.map((it, i) => (
        <li key={it.label} className="relative flex gap-4 pb-5 last:pb-0">
          {i < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-[0.9375rem] top-8 border-l border-ink" />}
          <span className="ui relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-ink bg-surface text-[0.8125rem] font-medium tabular-nums">{i + 1}</span>
          <div className="min-w-0 pt-0.5">
            <button type="button" data-node={it.label} aria-pressed={selected === i} onClick={() => onSelect(i)} className="ui text-left text-[0.9375rem] font-medium underline-offset-4 hover:underline">
              {it.label}
            </button>
            {stripLabel(it.label, it.detail) !== it.label && <p className="mt-0.5 text-[0.875rem] leading-snug text-text-2">{stripLabel(it.label, it.detail)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---------- compare ----------

function Compare({ d, selected, onSelect }: { d: Diagram; selected: number | null; onSelect: (i: number) => void }) {
  const cols: { side: Item["side"]; title: string }[] = [
    { side: "left", title: d.sides.left || "A" },
    { side: "both", title: "Both" },
    { side: "right", title: d.sides.right || "B" },
  ];
  const shown = cols.filter((c) => c.side !== "both" || d.items.some((it) => it.side === "both"));
  return (
    <div className={cn("grid border border-ink", shown.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
      {shown.map((c, k) => (
        <div key={c.side} className={cn(k > 0 && "border-t border-ink sm:border-l sm:border-t-0")}>
          <div className="diagram-head px-3 py-1.5 text-center text-[0.8125rem] font-medium">{c.title}</div>
          <ul className="divide-y divide-border">
            {d.items.map((it, i) =>
              it.side === c.side ? (
                <li key={it.label}>
                  <button type="button" data-node={it.label} aria-pressed={selected === i} onClick={() => onSelect(i)} className="block w-full px-3 py-2 text-left hover:bg-surface-2 aria-pressed:bg-surface-2">
                    <span className="ui block text-[0.875rem] font-medium">{it.label}</span>
                    {stripLabel(it.label, it.detail) !== it.label && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-text-2">{stripLabel(it.label, it.detail)}</span>}
                  </button>
                </li>
              ) : null,
            )}
            {!d.items.some((it) => it.side === c.side) && <li className="ui px-3 py-2 text-center text-[0.75rem] text-muted">Nothing here</li>}
          </ul>
        </div>
      ))}
    </div>
  );
}

// ---------- timeline ----------

function Timeline({ items, selected, onSelect }: { items: Item[]; selected: number | null; onSelect: (i: number) => void }) {
  return (
    <ol className="relative ml-2 border-l border-ink pl-6">
      {items.map((it, i) => (
        <li key={it.label} className="relative pb-5 last:pb-0">
          <span aria-hidden className="absolute -left-[1.8125rem] top-1.5 size-2.5 rounded-full bg-ink" />
          {it.when && <div className="label !text-text">{it.when}</div>}
          <Node item={it} index={i} selected={selected === i} onSelect={onSelect} className="mt-1 text-left" />
          <p className="mt-1 text-[0.875rem] leading-snug text-text-2">{stripLabel(it.label, it.detail)}</p>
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
            <Node key={it.label} item={it} index={items.indexOf(it)} selected={selected === items.indexOf(it)} onSelect={onSelect} compact />
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- balance (A = B + C, or a reaction) ----------

function BalanceSide({ list, selected, onSelect }: { list: { it: Item; i: number }[]; selected: number | null; onSelect: (i: number) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {list.map(({ it, i }, k) => (
        <div key={it.label} className="flex items-center gap-2">
          {k > 0 && <span className="text-xl" aria-hidden>+</span>}
          <div className="flex flex-col items-center gap-1">
            <Node item={it} index={i} selected={selected === i} onSelect={onSelect} className="min-w-24" />
            {it.value && (
              <span className="ui text-[0.75rem] font-medium tabular-nums">{it.value}</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

function Balance({ d, items, selected, onSelect }: { d: Diagram; items: Item[]; selected: number | null; onSelect: (i: number) => void }) {
  const side = (s: "left" | "right") => items.map((it, i) => ({ it, i })).filter(({ it }) => (it.side === "both" ? s === "left" : it.side === s));
  const left = side("left");
  const right = side("right");
  const relation = d.relation.trim() || "=";
  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-4">
      <BalanceSide list={left} selected={selected} onSelect={onSelect} />
      <span className="flex size-10 shrink-0 items-center justify-center text-3xl" aria-label={relation === "=" ? "equals" : "becomes"}>
        {relation}
      </span>
      <BalanceSide list={right} selected={selected} onSelect={onSelect} />
    </div>
  );
}

/** "Equity: the owner's claim" → "the owner's claim" (the label is already shown in bold). */
function stripLabel(label: string, detail: string): string {
  const d = detail.trim();
  return d.toLowerCase().startsWith(`${label.toLowerCase()}:`) ? d.slice(label.length + 1).trim() : d;
}

// ---------- the diagram ----------

/** A whole diagram: title, picture, caption, and the detail of whatever node is tapped. */
export function DiagramView({ diagram, compact = false, titled = true, onRedraw, className }: { diagram: Diagram; compact?: boolean; titled?: boolean; onRedraw?: () => void; className?: string }) {
  const [boxRef, width] = useWidth<HTMLDivElement>();
  const narrow = width > 0 && width < 520;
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
  const sel = selected !== null ? items[selected] : null;
  // Cause/effect with no usable arrows reads better as a simple list of steps.
  const kind =
    diagram.kind === "cause_effect" && !edges.length ? "process" : diagram.kind === "trend" && !diagram.trends.length ? "process" : diagram.kind;
  // These templates print each idea's explanation right in the picture.
  const inlineDetails = kind === "timeline" || kind === "compare" || (kind === "process" && !compact);

  return (
    <figure className={cn("diagram", className)} aria-label={`${KIND_LABEL[kind]} diagram: ${diagram.title}`}>
      {titled && (!compact || onRedraw) && (
        <div className="mb-4 flex items-baseline gap-3">
          <div className="min-w-0 flex-1">
            <div className="label">{KIND_LABEL[kind]}</div>
            {!compact && <div className="font-display text-xl leading-tight">{diagram.title}</div>}
          </div>
          {onRedraw && (
            <button type="button" onClick={onRedraw} className="ui flex items-center gap-1 text-[0.8125rem] text-text-2 underline decoration-border-strong underline-offset-4 hover:text-text">
              <RefreshCw className="size-3" aria-hidden /> Redraw
            </button>
          )}
        </div>
      )}
      <div ref={boxRef} className={cn("overflow-x-auto", kind !== "cycle" && "py-1")}>
        {kind === "process" && <Process items={items} selected={selected} onSelect={pick} compact={compact} />}
        {kind === "cycle" && <Cycle items={items} selected={selected} onSelect={pick} compact={compact || narrow} />}
        {kind === "cause_effect" &&
          (narrow ? (
            <Pairs items={items} edges={edges} selected={selected} onSelect={pick} />
          ) : (
            <Layered items={items} edges={edges} vertical={false} selected={selected} onSelect={pick} compact={compact} />
          ))}
        {kind === "hierarchy" &&
          (narrow ? <Tree items={items} edges={edges} selected={selected} onSelect={pick} /> : <Layered items={items} edges={edges} vertical selected={selected} onSelect={pick} compact={compact} />)}
        {kind === "compare" && <Compare d={{ ...diagram, items }} selected={selected} onSelect={pick} />}
        {kind === "timeline" && <Timeline items={items} selected={selected} onSelect={pick} />}
        {kind === "trend" && <Trend d={diagram} items={items} selected={selected} onSelect={pick} />}
        {kind === "balance" && <Balance d={diagram} items={items} selected={selected} onSelect={pick} />}
      </div>
      {!inlineDetails && !(kind === "trend" && !trendExamples(diagram, items).length) && (
        <div aria-live="polite" className="mt-5 border-l-[2px] border-ink pl-3 text-[0.875rem] leading-snug">
          {sel ? (
            <>
              <b className="ui font-medium">{sel.label}.</b> {stripLabel(sel.label, sel.detail)}
            </>
          ) : (
            <span className="ui text-[0.8125rem] text-muted">Select a box to read what it means.</span>
          )}
        </div>
      )}
      {diagram.caption && <figcaption className="mt-4 text-[0.9375rem] italic leading-snug text-text-2">{diagram.caption}</figcaption>}
      {/* Screen readers get the relationships as text. */}
      {edges.length > 0 && (
        <ul className="sr-only">
          {edges.map((e, i) => (
            <li key={i}>
              {e.from} {e.label || "→"} {e.to}
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
