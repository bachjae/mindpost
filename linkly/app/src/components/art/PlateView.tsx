"use client";
// A textbook plate: a detailed drawing with its parts named the way a biology book does it.
// Wide: names in two margins, each joined to its part by a hairline leader. Narrow: numbered tags on the
// drawing, and the caller lists the names underneath. Quiz: the names are hidden until found.
import type { KeyboardEvent } from "react";
import { useMemo } from "react";
import type { PlateFit } from "./plates";

export interface PlateState {
  selected: number | null;
  onSelect: (i: number) => void;
  /** Quiz: which parts are found, and the one just missed. Null when exploring. */
  quiz: { found: Set<number>; wrong: number | null } | null;
  /** Two parts being talked about together. */
  lit?: number[];
}

const FONT = 14;
const ROW = 27; // the least room between two names in a margin
const TAG = 22; // a number tag on the drawing (narrow)

function press(fn: () => void) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: fn,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        fn();
      }
    },
  };
}

/** Spread wanted positions apart by at least `gap`, keeping them inside [lo, hi] and as close as possible to where they want to be. */
function spread(want: number[], gap: number, lo: number, hi: number): number[] {
  const order = want.map((y, i) => [y, i] as const).sort((a, b) => a[0] - b[0]);
  const ys = order.map(([y]) => y);
  // Too many for the room: share it out evenly.
  if ((ys.length - 1) * gap > hi - lo) {
    const step = ys.length > 1 ? (hi - lo) / (ys.length - 1) : 0;
    const out = new Array<number>(want.length);
    order.forEach(([, i], k) => (out[i] = lo + k * step));
    return out;
  }
  for (let pass = 0; pass < 40; pass++) {
    let moved = false;
    for (let k = 0; k < ys.length; k++) {
      const min = k === 0 ? lo : ys[k - 1] + gap;
      if (ys[k] < min) {
        ys[k] = min;
        moved = true;
      }
    }
    for (let k = ys.length - 1; k >= 0; k--) {
      const max = k === ys.length - 1 ? hi : ys[k + 1] - gap;
      if (ys[k] > max) {
        ys[k] = max;
        moved = true;
      }
    }
    if (!moved) break;
  }
  const out = new Array<number>(want.length);
  order.forEach(([, i], k) => (out[i] = ys[k]));
  return out;
}

/** About how wide a name is at the label size (Inter-like). */
const textWidth = (s: string) => s.length * FONT * 0.54;
/** A long name goes on two lines, split at the space nearest its middle. */
function lines(s: string, room: number): string[] {
  if (textWidth(s) <= room || !s.includes(" ")) return [clip(s, room)];
  const spaces = [...s.matchAll(/ /g)].map((m) => m.index ?? 0);
  const at = spaces.reduce((best, i) => (Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2) ? i : best), spaces[0]);
  return [clip(s.slice(0, at), room), clip(s.slice(at + 1), room)];
}
const clip = (s: string, room: number) => {
  const n = Math.max(6, Math.floor(room / (FONT * 0.54)));
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
};

export function PlateView({ fit, width, maxHeight, narrow, selected, onSelect, quiz, lit = [] }: { fit: PlateFit; width: number; maxHeight: number; narrow: boolean } & PlateState) {
  const { plate, entries } = fit;
  const [bx, by, bw, bh] = plate.box;

  const layout = useMemo(() => {
    if (width <= 0) return null;
    if (narrow) {
      const s = Math.min(width / bw, maxHeight / bh);
      const dw = bw * s;
      const dh = bh * s;
      const x0 = (width - dw) / 2;
      const y0 = 4;
      const at = entries.map((e) => ({ x: x0 + (e.part.x - bx) * s, y: y0 + (e.part.y - by) * s }));
      // Tags start on their parts and are pushed apart until none overlap.
      const tags = at.map((p) => ({ ...p }));
      const minD = TAG + 3;
      for (let pass = 0; pass < 80; pass++) {
        let moved = false;
        for (let a = 0; a < tags.length; a++)
          for (let b = a + 1; b < tags.length; b++) {
            const dx = tags[b].x - tags[a].x;
            const dy = tags[b].y - tags[a].y;
            if (Math.abs(dx) >= minD || Math.abs(dy) >= minD) continue;
            const push = (minD - Math.max(Math.abs(dx), Math.abs(dy))) / 2 + 0.5;
            // Move apart along the axis they are already furthest apart on.
            if (Math.abs(dx) >= Math.abs(dy)) {
              const d = dx === 0 ? 1 : Math.sign(dx);
              tags[a].x -= push * d;
              tags[b].x += push * d;
            } else {
              const d = dy === 0 ? 1 : Math.sign(dy);
              tags[a].y -= push * d;
              tags[b].y += push * d;
            }
            moved = true;
          }
        for (const t of tags) {
          t.x = Math.min(width - TAG / 2 - 1, Math.max(TAG / 2 + 1, t.x));
          t.y = Math.min(y0 + dh - TAG / 2, Math.max(y0 + TAG / 2, t.y));
        }
        if (!moved) break;
      }
      return { mode: "narrow" as const, x0, y0, dw, dh, h: dh + 8, at, tags };
    }

    // Wide: a margin for names on each side. A part on the left half is named on the left.
    const cx = bx + bw / 2;
    const side = entries.map((e) => (e.part.x < cx ? "l" : "r"));
    const longest = (k: "l" | "r") => Math.max(0, ...entries.filter((_, i) => side[i] === k).map((e) => textWidth(e.label)));
    const colMax = Math.min(200, Math.max(120, width * 0.22));
    const colL = Math.min(colMax, Math.max(side.includes("l") ? 64 : 0, longest("l")));
    const colR = Math.min(colMax, Math.max(side.includes("r") ? 64 : 0, longest("r")));
    const gap = 28; // where the leaders turn
    const room = width - colL - colR - 2 * gap - 8;
    const s = Math.min(room / bw, maxHeight / bh);
    const dw = bw * s;
    const dh = bh * s;
    const x0 = Math.round((width - dw) / 2 + (colL - colR) / 2);
    const y0 = 6;
    const at = entries.map((e) => ({ x: x0 + (e.part.x - bx) * s, y: y0 + (e.part.y - by) * s }));
    const ly = new Array<number>(entries.length);
    for (const k of ["l", "r"] as const) {
      const ids = entries.map((_, i) => i).filter((i) => side[i] === k);
      const col = k === "l" ? colL : colR;
      const wraps = ids.some((i) => textWidth(entries[i].label) > col);
      const ys = spread(
        ids.map((i) => at[i].y),
        wraps ? ROW + 10 : ROW,
        y0 + 10,
        y0 + dh - 10,
      );
      ids.forEach((i, j) => (ly[i] = ys[j]));
    }
    const edgeL = x0 - gap;
    const edgeR = x0 + dw + gap;
    return { mode: "wide" as const, x0, y0, dw, dh, h: dh + 12, at, side, ly, edgeL, edgeR, colL, colR };
  }, [width, narrow, maxHeight, entries, bx, by, bw, bh]);

  if (!layout) return <div style={{ height: 240 }} />;
  const { x0, y0, dw, dh, h, at } = layout;
  const anyPicked = selected !== null || lit.length > 0;

  return (
    <svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} className="plate block select-none" role="group" aria-label={plate.title} style={{ fontFamily: "var(--font-ui)" }}>
      <rect className="plate-paper" x={x0 - 10} y={y0 - 4} width={dw + 20} height={dh + 8} rx="14" />
      <image href={plate.src} x={x0} y={y0} width={dw} height={dh} preserveAspectRatio="xMidYMid meet" />

      {layout.mode === "wide"
        ? entries.map((e, i) => {
            const left = layout.side[i] === "l";
            const y = layout.ly[i];
            const a = at[i];
            const on = selected === i || lit.includes(i);
            const found = !!quiz?.found.has(i);
            const wrong = quiz?.wrong === i;
            const hidden = !!quiz && !found;
            const edge = left ? layout.edgeL : layout.edgeR;
            const tx = left ? edge - 8 : edge + 8;
            const col = left ? layout.colL : layout.colR;
            const rows = lines(e.label, col);
            const w = hidden ? 30 : Math.min(col, Math.max(...rows.map(textWidth))) + 4;
            const dim = anyPicked && !on && !quiz;
            return (
              <g
                key={i}
                {...press(() => onSelect(i))}
                data-node={hidden ? undefined : e.label}
                data-pin={hidden ? i : undefined}
                aria-label={hidden ? `Unnamed part ${i + 1}` : e.label}
                aria-pressed={selected === i}
                className={`plate-label cursor-pointer outline-none ${wrong ? "art-shake" : ""}`}
                opacity={dim ? 0.42 : 1}
              >
                <path d={`M${tx + (left ? 4 : -4)} ${y}H${edge}L${a.x} ${a.y}`} fill="none" stroke="transparent" strokeWidth="14" />
                <path d={`M${tx + (left ? 4 : -4)} ${y}H${edge}L${a.x} ${a.y}`} fill="none" className="plate-leader" strokeWidth={on ? 1.5 : 1} data-on={on || undefined} />
                <circle cx={a.x} cy={a.y} r={on ? 4.5 : 3.25} className="plate-dot" strokeWidth="1.5" data-on={on || undefined} />
                <circle cx={a.x} cy={a.y} r="12" fill="transparent" />
                <rect x={left ? tx - w : tx} y={y - 8 - rows.length * 8} width={w} height={16 + rows.length * 10} fill="transparent" />
                {hidden ? (
                  <g className="plate-slot" data-wrong={wrong || undefined}>
                    <rect x={left ? tx - 26 : tx} y={y - 11} width="26" height="22" rx="6" />
                    <text x={left ? tx - 13 : tx + 13} y={y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600">
                      ?
                    </text>
                  </g>
                ) : (
                  <text x={tx} y={y + 0.5} textAnchor={left ? "end" : "start"} dominantBaseline="central" fontSize={FONT} fontWeight={on || found ? 600 : 500} className="plate-name" data-found={found || undefined} data-extra={e.item < 0 || undefined}>
                    {rows.map((r, k) => (
                      <tspan key={k} x={tx} dy={k === 0 ? (rows.length - 1) * -8.5 : 17}>
                        {found && !left && k === 0 && "✓ "}
                        {r}
                        {found && left && k === rows.length - 1 && " ✓"}
                      </tspan>
                    ))}
                  </text>
                )}
              </g>
            );
          })
        : entries.map((e, i) => {
            const t = layout.tags[i];
            const a = at[i];
            const on = selected === i || lit.includes(i);
            const found = !!quiz?.found.has(i);
            const wrong = quiz?.wrong === i;
            const hidden = !!quiz && !found;
            const far = Math.hypot(t.x - a.x, t.y - a.y) > 6;
            return (
              <g
                key={i}
                {...press(() => onSelect(i))}
                data-node={hidden ? undefined : e.label}
                data-pin={i}
                aria-label={hidden ? `Unnamed part ${i + 1}` : e.label}
                aria-pressed={selected === i}
                className={`plate-label cursor-pointer outline-none ${wrong ? "art-shake" : ""}`}
              >
                {far && <path d={`M${t.x} ${t.y}L${a.x} ${a.y}`} className="plate-leader" strokeWidth="1" />}
                {far && <circle cx={a.x} cy={a.y} r="2.5" className="plate-dot" strokeWidth="1.25" />}
                <circle cx={t.x} cy={t.y} r={TAG / 2 + 8} fill="transparent" />
                <g className="plate-tag" data-on={on || found || undefined} data-wrong={wrong || undefined}>
                  <rect x={t.x - TAG / 2} y={t.y - TAG / 2} width={TAG} height={TAG} rx="6.5" strokeWidth="1" />
                  <text x={t.x} y={t.y + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="12" fontWeight="600" style={{ fontVariantNumeric: "tabular-nums" }}>
                    {quiz ? (found ? "✓" : "?") : i + 1}
                  </text>
                </g>
              </g>
            );
          })}
    </svg>
  );
}
