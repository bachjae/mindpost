"use client";
// Shows a big illustration with its parts labelled. Wide: names sit on the picture.
// Narrow: numbered pins, with the names listed underneath by the caller. Quiz: every name is hidden until found.
import type { KeyboardEvent, ReactNode } from "react";
import { INK } from "./palette";

export interface Spot {
  /** Where the part is (800 × 500 space). */
  x: number;
  y: number;
  /** Where its name sits. */
  lx: number;
  ly: number;
  label: string;
}

export interface SpotState {
  selected: number | null;
  onSelect: (i: number) => void;
  /** Quiz: which spots are found, and the one just missed. Null when exploring. */
  quiz: { found: Set<number>; wrong: number | null } | null;
}

const clip = (s: string, n = 22) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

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

export function PictureFrame({ children, label, className }: { children: ReactNode; label: string; className?: string }) {
  return (
    <svg viewBox="0 0 800 500" className={`art-svg ${className ?? "block h-auto w-full rounded-2xl"}`} role="group" aria-label={label} style={{ fontFamily: "var(--font-ui)" }}>
      <g {...INK}>{children}</g>
    </svg>
  );
}

/** The names (or pins) drawn over a picture. */
export function Spots({ spots, narrow, selected, onSelect, quiz }: { spots: Spot[]; narrow: boolean } & SpotState) {
  const pinR = narrow ? 24 : 17;
  return (
    <g stroke="none">
      {spots.map((s, i) => {
        const on = selected === i;
        const found = quiz?.found.has(i);
        const wrong = quiz?.wrong === i;
        const showName = !narrow && (!quiz || found);
        const text = clip(s.label);
        // A name is a small paper callout: hairline edge, soft shadow, ink text. Picked or found: solid ink.
        const w = Math.max(52, text.length * 8.1 + 24);
        const far = Math.hypot(s.lx - s.x, s.ly - s.y) > 34;
        // Keep the name inside the picture.
        const lx = Math.min(800 - w / 2 - 8, Math.max(w / 2 + 8, s.lx));
        const ly = Math.min(500 - 20, Math.max(20, s.ly));
        const dark = found || on;
        if (showName) {
          return (
            <g key={i} {...press(() => onSelect(i))} data-node={s.label} aria-label={s.label} aria-pressed={on} className="art-spot cursor-pointer outline-none">
              {far && <path d={`M${lx} ${ly}L${s.x} ${s.y}`} stroke="var(--art-ink)" strokeOpacity="0.55" strokeWidth="1.25" strokeLinecap="round" />}
              {far && <circle cx={s.x} cy={s.y} r="3.75" fill="var(--art-ink)" stroke="#fffdf9" strokeWidth="1.75" />}
              <rect x={lx - w / 2} y={ly - 13} width={w} height="28" rx="9" fill="rgba(58,51,43,0.10)" />
              <rect className="art-chip" x={lx - w / 2} y={ly - 14} width={w} height="28" rx="9" fill={dark ? "var(--art-ink)" : "#fffdf9"} stroke={dark ? "var(--art-ink)" : "rgba(58,51,43,0.22)"} strokeWidth="1" />
              <text x={lx} y={ly + 0.5} textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="600" letterSpacing="-0.01em" fill={dark ? "#fffdf9" : "var(--art-ink)"}>
                {text}
              </text>
            </g>
          );
        }
        return (
          <g key={i} {...press(() => onSelect(i))} data-node={quiz && !found ? undefined : s.label} data-pin={i} aria-label={quiz && !found ? `Unnamed part ${i + 1}` : s.label} aria-pressed={on} className={`art-spot cursor-pointer outline-none ${wrong ? "art-shake" : ""}`}>
            <circle cx={s.x} cy={s.y} r={pinR + 10} fill="transparent" />
            <circle cx={s.x} cy={s.y + 1.5} r={pinR} fill="rgba(58,51,43,0.12)" />
            <circle className="art-chip" cx={s.x} cy={s.y} r={pinR} fill={dark ? "var(--art-ink)" : "#fffdf9"} stroke={dark ? "var(--art-ink)" : "rgba(58,51,43,0.3)"} strokeWidth={narrow ? 2 : 1.25} strokeDasharray={wrong ? "4 4" : undefined} />
            <text x={s.x} y={s.y + 1} textAnchor="middle" dominantBaseline="central" fontSize={narrow ? 22 : 15} fontWeight="600" fill={dark ? "#fffdf9" : "var(--art-ink)"} style={{ fontVariantNumeric: "tabular-nums" }}>
              {quiz ? (found ? "✓" : "?") : i + 1}
            </text>
          </g>
        );
      })}
    </g>
  );
}
