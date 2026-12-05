// Building blocks shared by the big illustrations.
import type { ReactNode } from "react";
import { C } from "./palette";

export type Pt = [number, number];

/** A smooth path through points. */
export function smooth(pts: Pt[]): string {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  if (pts.length === 2) return `${d} L${pts[1][0]} ${pts[1][1]}`;
  for (let i = 1; i <= pts.length - 2; i++) {
    const end: Pt = i === pts.length - 2 ? pts[i + 1] : [(pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2];
    d += ` Q${pts[i][0]} ${pts[i][1]} ${end[0]} ${end[1]}`;
  }
  return d;
}

/** A flowing arrow: a slim coloured line with a soft paper edge, slow moving dashes and a small drawn head. */
export function Flow({ pts, color = C.deep, width = 6, still = false, head = true }: { pts: Pt[]; color?: string; width?: number; still?: boolean; head?: boolean }) {
  const d = smooth(pts);
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  // Rounded so the server and the browser print the same number.
  const ang = Math.round((Math.atan2(b[1] - a[1], b[0] - a[0]) * 1800) / Math.PI) / 10;
  // Drawn at about half the old weight: an arrow points, it doesn't shout.
  const w = Math.max(2.5, width * 0.55);
  const h = w * 2.6;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={C.white} strokeWidth={w + 3} opacity="0.7" />
      <path d={d} stroke={color} strokeWidth={w} />
      {!still && <path d={d} stroke={C.white} strokeWidth={w * 0.38} strokeDasharray="3 13" opacity="0.75" className="art-flow" />}
      {head && (
        <path
          d={`M${-h * 0.35} ${-h * 0.62} L${h * 0.75} 0 L${-h * 0.35} ${h * 0.62}z`}
          transform={`translate(${b[0]} ${b[1]}) rotate(${ang})`}
          fill={color}
          stroke={color}
          strokeWidth="1.5"
        />
      )}
    </g>
  );
}

/** A fluffy cloud centred on (x, y). */
export function Cloud({ x, y, s = 1, fill = C.white }: { x: number; y: number; s?: number; fill?: string }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s}) translate(-33 -33)`}
      d="M17 46h31a10 10 0 0 0 2-19.8A14 14 0 0 0 23 22a12 12 0 0 0-6 24z"
      fill={fill}
      strokeWidth={1.75 / s + 0.6}
    />
  );
}

export function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-5 0v-26h10V0z" fill={C.soil} />
      <path d="M0 -78c13 0 21 9 21 18 9 3 13 10 13 17 0 11-10 18-21 18h-26c-11 0-21-7-21-18 0-7 4-14 13-17 0-9 8-18 21-18z" fill={C.leaf} />
    </g>
  );
}

/** Text drawn inside a picture (not a tappable label). */
export function Note({ x, y, children, size = 15, fill = C.ink, anchor = "middle" }: { x: number; y: number; children: ReactNode; size?: number; fill?: string; anchor?: "start" | "middle" | "end" }) {
  return (
    <text x={x} y={y} textAnchor={anchor} dominantBaseline="central" fontSize={size} fontWeight="600" fill={fill} stroke="none" style={{ fontFamily: "inherit" }}>
      {children}
    </text>
  );
}

export interface ScenePart {
  id: string;
  /** Default name, used when the student's notes don't mention this part. */
  name: string;
  /** One plain sentence about the part. */
  about: string;
  /** Words in a concept that mean this part. */
  match: RegExp;
  /** Where the part is in the picture. */
  x: number;
  y: number;
  /** Where its label sits. */
  lx: number;
  ly: number;
  /** Only shown when the notes mention it. */
  optional?: boolean;
}

export interface Scene {
  id: string;
  title: string;
  /** Words in the topic that suggest this picture. */
  topic: RegExp;
  parts: ScenePart[];
  /** Draws the picture (800 × 500). `has` says whether an optional part is in use. */
  art: (has: (id: string) => boolean) => ReactNode;
}
