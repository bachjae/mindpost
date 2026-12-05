"use client";
// Renders a picture the AI composed: ready-made drawings, plain shapes, arrows and words, all in the house style.
import type { KeyboardEvent } from "react";
import { glyphFor, tintFor } from "@/lib/art/match";
import type { Sketch } from "@/lib/types";
import { GlyphAt } from "./glyphs";
import { Flow, smooth, type Pt } from "./kit";
import { C } from "./palette";
import { PictureFrame } from "./SceneView";

type Shape = Sketch["shapes"][number];

const FILL: Record<Shape["color"], string> = { blue: C.water, green: C.leaf, yellow: C.sun, red: C.red, purple: C.purple, orange: C.orange, brown: C.soil, grey: C.grey, white: C.white };
const SOFT: Record<Shape["color"], string> = { blue: "#D6E6EE", green: "#D7E8CF", yellow: "#F6E3B0", red: "#F2D1CC", purple: "#E2DAF0", orange: "#F5D9C2", brown: "#EBD3BC", grey: "#E6E2DA", white: "#FFFDF9" };
const BG: Record<Sketch["background"], string> = { sky: "#E3EEF3", paper: "#FBF5EA", night: "#DCD9EC", water: "#DCEBEF", lab: "#E7EFE1" };

const X = (v: number) => Math.min(96, Math.max(4, v)) * 8;
const Y = (v: number) => Math.min(95, Math.max(5, v)) * 5;

/** Up to three short lines. */
function wrap(text: string, perLine: number): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && `${last} ${word}`.length <= perLine) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines.slice(0, 3);
}

function Words({ x, y, text, size = 15, perLine = 14, halo = false }: { x: number; y: number; text: string; size?: number; perLine?: number; halo?: boolean }) {
  const lines = wrap(text, perLine);
  return (
    <text textAnchor="middle" fontSize={size} fontWeight="600" fill={C.ink} stroke={halo ? "#fff" : "none"} strokeWidth={halo ? 5 : 0} paintOrder="stroke" strokeLinejoin="round">
      {lines.map((l, i) => (
        <tspan key={i} x={x} y={y + (i - (lines.length - 1) / 2) * size * 1.15} dominantBaseline="central">
          {l}
        </tspan>
      ))}
    </text>
  );
}

/** A path's points on the 800 x 500 canvas (pairs of 0-100 numbers; an odd one out is dropped). */
function pathPoints(s: Shape): Pt[] {
  const flat = (s.points ?? []).filter((n) => Number.isFinite(n));
  const pts: Pt[] = [];
  for (let k = 0; k + 1 < flat.length; k += 2) pts.push([X(flat[k]), Y(flat[k + 1])]);
  return pts;
}

/** The parts of a sketch a student can tap, in order. */
export function sketchEntries(sketch: Sketch): { label: string; detail: string; shape: number }[] {
  return sketch.shapes
    .map((s, shape) => ({ s, shape }))
    .filter(({ s }) => s.about.trim() && s.kind !== "label" && s.kind !== "line")
    .map(({ s, shape }) => ({ label: s.text.trim() || (s.kind === "arrow" ? "Arrow" : s.kind === "path" ? "Shape" : "Part"), detail: s.about, shape }));
}

export function SketchView({ sketch, selected, onSelect }: { sketch: Sketch; selected: number | null; onSelect: (entry: number) => void }) {
  const entries = sketchEntries(sketch);
  const entryOf = (shape: number) => entries.findIndex((e) => e.shape === shape);
  // Filled outlines sit at the back (they are usually the big thing the rest is drawn on).
  const order = (s: Shape) => (s.kind === "path" && s.closed ? -1 : s.kind === "line" || s.kind === "path" ? 0 : s.kind === "arrow" ? 1 : s.kind === "label" ? 3 : 2);
  const shapes = sketch.shapes.map((s, i) => ({ s, i })).sort((a, b) => order(a.s) - order(b.s));
  return (
    <PictureFrame label={`Picture: ${sketch.title}`}>
      <rect width="800" height="500" fill={BG[sketch.background] ?? BG.paper} stroke="none" />
      {sketch.background === "sky" && <path d="M0 400c160-30 320 10 480 0s220-20 320-6v106H0z" fill="#BFD9B4" stroke="none" />}
      {shapes.map(({ s, i }) => {
        const e = entryOf(i);
        const on = e >= 0 && selected === e;
        const tap =
          e >= 0
            ? {
                role: "button" as const,
                tabIndex: 0,
                "aria-label": entries[e].label,
                "aria-pressed": on,
                "data-node": entries[e].label,
                className: "art-spot cursor-pointer outline-none",
                onClick: () => onSelect(e),
                onKeyDown: (ev: KeyboardEvent) => {
                  if (ev.key === "Enter" || ev.key === " ") {
                    ev.preventDefault();
                    onSelect(e);
                  }
                },
              }
            : {};
        const x = X(s.x);
        const y = Y(s.y);
        if (s.kind === "arrow" || s.kind === "line") {
          const x2 = X(s.x2);
          const y2 = Y(s.y2);
          if (Math.hypot(x2 - x, y2 - y) < 12) return null;
          const bend = 0.12;
          const mx = (x + x2) / 2 - (y2 - y) * bend;
          const my = (y + y2) / 2 + (x2 - x) * bend;
          const text = s.text.trim();
          const w = text.length * 7.6 + 18;
          return (
            <g key={i} {...tap}>
              {s.kind === "arrow" ? (
                <Flow pts={[[x, y], [mx, my], [x2, y2]]} color={on ? "var(--art-pick)" : s.color === "white" ? C.dgrey : FILL[s.color]} width={on ? 7 : 5} />
              ) : (
                <path d={`M${x} ${y}L${x2} ${y2}`} stroke={C.ink} strokeWidth="2.25" strokeDasharray="2 8" />
              )}
              {text && s.kind === "arrow" && (
                <g stroke="none">
                  <rect x={(x + mx * 2 + x2) / 4 - w / 2} y={(y + my * 2 + y2) / 4 - 12} width={w} height="24" rx="8" fill="#fffdf9" stroke="rgba(58,51,43,0.22)" strokeWidth="1" />
                  <text x={(x + mx * 2 + x2) / 4} y={(y + my * 2 + y2) / 4 + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="600" fill={C.ink}>
                    {text.slice(0, 24)}
                  </text>
                </g>
              )}
            </g>
          );
        }
        if (s.kind === "label") return <Words key={i} x={x} y={y} text={s.text} halo perLine={18} />;
        if (s.kind === "path") {
          // The AI's own outline: x,y pairs on the 0-100 canvas, drawn smoothly through.
          const pts = pathPoints(s);
          if (pts.length < 2) return null;
          const closed = !!s.closed && pts.length >= 3;
          const d = closed ? `${smooth([...pts, pts[0], pts[1]])}Z` : smooth(pts);
          const cx = pts.reduce((n, p) => n + p[0], 0) / pts.length;
          const cy = pts.reduce((n, p) => n + p[1], 0) / pts.length;
          const text = s.text.trim();
          return (
            <g key={i} {...tap}>
              {closed ? (
                <path d={d} fill={SOFT[s.color]} stroke={on ? "var(--art-pick)" : C.ink} strokeWidth={on ? 3 : 1.75} strokeLinejoin="round" />
              ) : (
                <>
                  <path d={d} fill="none" stroke="transparent" strokeWidth="22" />
                  <path d={d} fill="none" stroke={on ? "var(--art-pick)" : s.color === "white" ? C.dgrey : FILL[s.color]} strokeWidth={on ? 4.5 : 3} strokeLinecap="round" strokeLinejoin="round" />
                </>
              )}
              {text && <Words x={closed ? cx : pts[pts.length - 1][0]} y={closed ? cy : pts[pts.length - 1][1] - 18} text={text} size={13} halo={!closed} />}
            </g>
          );
        }
        if (s.kind === "picture") {
          const size = Math.min(210, Math.max(64, s.w * 8));
          const name = glyphFor(s.text);
          return (
            <g key={i} {...tap}>
              {on && <circle cx={x} cy={y} r={size / 2 + 8} fill="none" stroke="var(--art-pick)" strokeWidth="2" strokeDasharray="3 7" />}
              <GlyphAt name={name || "?"} label={s.text} x={x} y={y} size={size} tint={tintFor(s.text)} />
            </g>
          );
        }
        if (s.kind === "circle") {
          const r = Math.min(120, Math.max(34, s.w * 4));
          return (
            <g key={i} {...tap}>
              <circle cx={x} cy={y} r={r} fill={SOFT[s.color]} stroke={on ? "var(--art-pick)" : C.ink} strokeWidth={on ? 3 : 1.75} />
              <Words x={x} y={y} text={s.text} size={r < 46 ? 12 : 14} perLine={Math.max(6, Math.round(r / 4.4))} />
            </g>
          );
        }
        const w = Math.min(420, Math.max(80, s.w * 8));
        const h = Math.min(260, Math.max(44, s.h * 5));
        return (
          <g key={i} {...tap}>
            <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="16" fill={SOFT[s.color]} stroke={on ? "var(--art-pick)" : C.ink} strokeWidth={on ? 3 : 1.75} />
            <Words x={x} y={y} text={s.text} perLine={Math.max(6, Math.round(w / 9))} />
          </g>
        );
      })}
    </PictureFrame>
  );
}
