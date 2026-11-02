"use client";
// The Metro map: every notebook is a line, every concept a station on it.
// Filled station = mastered, ringed = learning, amber dashed = fading, grey dashed = not connected yet.
import { useId, useMemo, type KeyboardEvent } from "react";
import { conceptMastery, isDue, LIT_THRESHOLD } from "@/lib/srs";
import { LINK_LINES, linkLine, notebookLine } from "@/lib/lines";
import { isGhost, type Notebook } from "@/lib/types";
import { cn } from "@/lib/util";

export type StationState = "lit" | "learning" | "fading" | "loose";

export interface Station {
  key: string;
  nbId: string;
  mapId: string;
  conceptId: string;
  label: string;
  mapTitle: string;
  state: StationState;
  pct: number;
}

export interface MetroLine {
  nb: Notebook;
  color: string;
  ink: string;
  letter: string;
  stations: Station[];
  lit: number;
}

/** Stations in reading order: map by map, left to right as laid out on each map. */
export function metroLines(notebooks: Notebook[], now = new Date()): MetroLine[] {
  return notebooks
    .filter((nb) => nb.maps.some((m) => m.concepts.length))
    .map((nb) => {
      const line = notebookLine(nb);
      const stations: Station[] = nb.maps.flatMap((m) =>
        [...m.concepts]
          .sort((a, b) => a.x - b.x || a.y - b.y)
          .map((c) => {
            const touching = m.links.filter((l) => !isGhost(l) && (l.source === c.id || l.target === c.id));
            const mastery = conceptMastery(m, c.id, now);
            const state: StationState = !touching.length
              ? "loose"
              : touching.some((l) => isDue(l.card, now))
                ? "fading"
                : mastery >= LIT_THRESHOLD
                  ? "lit"
                  : "learning";
            return { key: `${nb.id}:${m.id}:${c.id}`, nbId: nb.id, mapId: m.id, conceptId: c.id, label: c.label, mapTitle: m.title, state, pct: Math.round(mastery * 100) };
          }),
      );
      return { nb, color: line.color, ink: line.ink, letter: line.letter, stations, lit: stations.filter((s) => s.state === "lit").length };
    });
}

function stationLabel(s: Station): string {
  const what = s.state === "lit" ? `${s.pct}% mastered` : s.state === "fading" ? "fading, review due" : s.state === "learning" ? `${s.pct}% mastered` : "not connected yet";
  return `${s.label}, ${what}, in ${s.mapTitle}`;
}

interface District {
  key: string;
  nb: Notebook;
  mapTitle: string;
  top: number;
  height: number;
  stations: { s: Station; x: number; y: number; deg: number; side: LabelSide }[];
  tracks: { d: string; color: string; ghost: boolean; key: string }[];
}

type LabelSide = "right" | "left" | "below" | "above";

/** Which way the track leaves (x1, y1) toward (x2, y2), as "dx,dy" in -1..1. Mirrors octilinear(). */
function leaveDir(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax === ay) return `${Math.sign(dx)},${Math.sign(dy)}`;
  return ax > ay ? `${Math.sign(dx)},0` : `0,${Math.sign(dy)}`;
}

/** Put a station's name where no track leaves it, so lines never run through the words. */
function labelSide(dirs: Set<string>, x: number, label: string, W: number, PAD: number, r: number): LabelSide {
  const width = Math.min(22, label.length) * 8.2;
  const fitsRight = x + r + 7 + width <= W - 4 && x <= W - PAD - 150;
  const fitsLeft = x - r - 7 - width >= 4;
  if (fitsRight && !dirs.has("1,0")) return "right";
  if (fitsLeft && !dirs.has("-1,0")) return "left";
  if (!dirs.has("0,1")) return "below";
  if (!dirs.has("0,-1")) return "above";
  return fitsRight ? "right" : "left";
}

/** Track between two stations at metro angles: straight, then 45 degrees, then straight. */
function octilinear(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  if (ax >= ay) {
    const run = (ax - ay) / 2;
    return `L${x1 + sx * run},${y1} L${x2 - sx * run},${y2} L${x2},${y2}`;
  }
  const run = (ay - ax) / 2;
  return `L${x1},${y1 + sy * run} L${x2},${y2 - sy * run} L${x2},${y2}`;
}

/** Chain one group's links into as few lines as possible (each line a walk through stations). */
function chains(links: { a: string; b: string; ghost: boolean }[]): { a: string; b: string; ghost: boolean }[][] {
  const left = new Set(links.map((_, i) => i));
  const deg = (st: string) => [...left].filter((i) => links[i].a === st || links[i].b === st).length;
  const out: { a: string; b: string; ghost: boolean }[][] = [];
  while (left.size) {
    const stations = [...new Set([...left].flatMap((i) => [links[i].a, links[i].b]))];
    let at = stations.sort((p, q) => deg(p) - deg(q))[0];
    const chain: { a: string; b: string; ghost: boolean }[] = [];
    for (;;) {
      const next = [...left].find((i) => links[i].a === at || links[i].b === at);
      if (next === undefined) break;
      const l = links[next];
      const to = l.a === at ? l.b : l.a;
      chain.push({ a: at, b: to, ghost: l.ghost });
      left.delete(next);
      at = to;
    }
    out.push(chain);
  }
  return out;
}

/** Lay each concept map out as a district: real positions, snapped to a grid, joined by metro track. */
function layoutMetro(lines: MetroLine[], compact: boolean, narrow: boolean) {
  const W = compact ? 640 : narrow ? 600 : 980;
  const PAD = compact ? 24 : narrow ? 30 : 60;
  const HEAD = compact ? 10 : 64;
  const MAXH = compact ? 130 : narrow ? 520 : 400;
  const SNAP = compact ? 8 : 24;
  const R = compact ? 5 : 9;
  let y = compact ? 10 : 16;
  const districts: District[] = [];
  for (const line of lines) {
    for (const m of line.nb.maps) {
      if (!m.concepts.length) continue;
      const xs = m.concepts.map((c) => c.x);
      const ys = m.concepts.map((c) => c.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const spanX = Math.max(1, Math.max(...xs) - minX);
      const spanY = Math.max(1, Math.max(...ys) - minY);
      const scale = Math.min((W - PAD * 2 - (compact ? 0 : 120)) / spanX, MAXH / spanY, compact ? 0.4 : 1);
      const top = y + HEAD;
      const pos = new Map<string, { x: number; y: number }>();
      for (const c of m.concepts) {
        const sx = PAD + Math.round(((c.x - minX) * scale) / SNAP) * SNAP;
        const sy = top + Math.round(((c.y - minY) * scale) / SNAP) * SNAP;
        pos.set(c.id, { x: sx, y: sy });
      }
      const byKey = new Map(line.stations.filter((s) => s.mapId === m.id).map((s) => [s.conceptId, s]));
      const deg = (id: string) => m.links.filter((l) => l.source === id || l.target === id).length;
      const groups = new Map<string, { a: string; b: string; ghost: boolean }[]>();
      for (const l of m.links) {
        const g = linkLine(l.type);
        groups.set(g.color, [...(groups.get(g.color) ?? []), { a: l.source, b: l.target, ghost: isGhost(l) }]);
      }
      const tracks: District["tracks"] = [];
      for (const [color, ls] of groups) {
        // Real track and Lin's planned track are drawn separately (solid vs dashed).
        for (const ghost of [false, true]) {
          chains(ls.filter((l) => l.ghost === ghost)).forEach((ch, k) => {
            if (!ch.length) return;
            const p0 = pos.get(ch[0].a)!;
            let d = `M${p0.x},${p0.y}`;
            let prev = p0;
            for (const seg of ch) {
              const p = pos.get(seg.b)!;
              d += ` ${octilinear(prev.x, prev.y, p.x, p.y)}`;
              prev = p;
            }
            tracks.push({ d, color, ghost, key: `${color}-${ghost}-${k}` });
          });
        }
      }
      const dirs = new Map<string, Set<string>>();
      const addDir = (id: string, d: string) => dirs.set(id, (dirs.get(id) ?? new Set<string>()).add(d));
      for (const l of m.links) {
        const a = pos.get(l.source);
        const b = pos.get(l.target);
        if (!a || !b) continue;
        addDir(l.source, leaveDir(a.x, a.y, b.x, b.y));
        addDir(l.target, leaveDir(b.x, b.y, a.x, a.y));
      }
      const height = Math.round(spanY * scale);
      districts.push({
        key: `${line.nb.id}:${m.id}`,
        nb: line.nb,
        mapTitle: m.title,
        top,
        height,
        stations: m.concepts
          .map((c) => {
            const p = pos.get(c.id)!;
            const r = deg(c.id) >= 3 ? R + (compact ? 2 : 4) : R;
            return { s: byKey.get(c.id)!, ...p, deg: deg(c.id), side: labelSide(dirs.get(c.id) ?? new Set(), p.x, c.label, W, PAD, r) };
          })
          .filter((x) => x.s),
        tracks,
      });
      y = top + height + (compact ? 24 : 70);
    }
  }
  return { W, H: Math.max(compact ? 160 : 260, y), R, PAD, districts };
}

export function Metro({
  notebooks,
  onStationClick,
  compact = false,
  narrow = false,
  className,
}: {
  notebooks: Notebook[];
  onStationClick?: (nbId: string, mapId: string, conceptId: string) => void;
  compact?: boolean;
  /** Phone layout: a narrower drawing that needs less sideways scrolling. */
  narrow?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const lines = useMemo(() => metroLines(notebooks), [notebooks]);
  const { W, H, R, PAD, districts } = useMemo(() => layoutMetro(lines, compact, narrow), [lines, compact, narrow]);

  const onKey = (e: KeyboardEvent, s: Station) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onStationClick?.(s.nbId, s.mapId, s.conceptId);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      className={cn("block", className)}
      role={compact ? undefined : "group"}
      aria-hidden={compact ? true : undefined}
      aria-label={compact ? undefined : "Your metro map: each concept is a station, each link a stretch of track"}
    >
      <defs>
        <pattern id={`${uid}grid`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="var(--border)" strokeOpacity="0.45" strokeWidth="1" />
        </pattern>
      </defs>
      {!compact && <rect width={W} height={H} fill={`url(#${uid}grid)`} />}
      {!districts.length && (
        <text x={W / 2} y={H / 2} textAnchor="middle" fill="var(--text-2)" fontSize={compact ? 30 : 18} fontWeight={800}>
          No lines yet. Add notes to open your first line.
        </text>
      )}
      {districts.map((dist) => {
        const line = notebookLine(dist.nb);
        const lit = dist.stations.filter((x) => x.s.state === "lit").length;
        return (
          <g key={dist.key}>
            {!compact && (
              <g>
                <circle cx={PAD + 14} cy={dist.top - 40} r={14} fill={line.color} />
                <text x={PAD + 14} y={dist.top - 35} textAnchor="middle" fontSize={15} fontWeight={900} fill={line.ink}>
                  {line.letter}
                </text>
                <text x={PAD + 36} y={dist.top - 35} fontSize={16} fontWeight={900} fill="var(--text)">
                  {dist.nb.title}
                  <tspan fill="var(--text-2)" fontWeight={700}>
                    {"  ·  "}
                    {dist.mapTitle.length > 36 ? `${dist.mapTitle.slice(0, 35)}…` : dist.mapTitle}
                  </tspan>
                </text>
                <text x={W - PAD} y={dist.top - 35} textAnchor="end" fontSize={12} fontWeight={700} fill="var(--text-2)" fontFamily="var(--font-mono)">
                  {lit}/{dist.stations.length} LIT
                </text>
              </g>
            )}
            {dist.tracks.map((t) => (
              <path
                key={t.key}
                d={t.d}
                fill="none"
                stroke={t.color}
                strokeWidth={compact ? 4 : 8}
                strokeOpacity={t.ghost ? 0.85 : 1}
                strokeDasharray={t.ghost ? (compact ? "5 4" : "14 8") : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {dist.stations.map(({ s, x, y, deg, side }) => {
              const interchange = deg >= 3;
              const r = interchange ? R + (compact ? 2 : 4) : R;
              const fill = s.state === "lit" ? "var(--ink)" : "var(--surface)";
              const stroke = s.state === "fading" ? "var(--amber)" : s.state === "loose" ? "var(--muted)" : "var(--ink)";
              const half = Math.min(22, s.label.length) * 4.1;
              const lx = side === "right" ? x + r + 7 : side === "left" ? x - r - 7 : Math.min(Math.max(x, half + 4), W - half - 4);
              const ly = side === "below" ? y + r + 17 : side === "above" ? y - r - 7 : y + 5;
              const anchor = side === "right" ? "start" : side === "left" ? "end" : "middle";
              const body = (
                <>
                  <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={compact ? 2 : interchange ? 5 : 4} strokeDasharray={s.state === "fading" || s.state === "loose" ? "4 3" : undefined} />
                  {!compact && (
                    <text
                      x={lx}
                      y={ly}
                      textAnchor={anchor}
                      fontSize={14}
                      fontWeight={800}
                      fill={s.state === "loose" ? "var(--text-2)" : "var(--text)"}
                      stroke="var(--surface)"
                      strokeWidth={5}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                    >
                      {s.label.length > 22 ? `${s.label.slice(0, 21)}…` : s.label}
                    </text>
                  )}
                </>
              );
              if (compact || !onStationClick) return <g key={s.key}>{body}</g>;
              return (
                <g
                  key={s.key}
                  role="button"
                  tabIndex={0}
                  aria-label={stationLabel(s)}
                  className="metro-station cursor-pointer outline-none"
                  onClick={() => onStationClick(s.nbId, s.mapId, s.conceptId)}
                  onKeyDown={(e) => onKey(e, s)}
                >
                  <circle cx={x} cy={y} r={r + 12} fill="transparent" />
                  {body}
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

export function MetroLegend({ className }: { className?: string }) {
  const item = (fill: string, stroke: string, dashed: boolean, label: string, r = 6) => (
    <li className="flex items-center gap-2">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
        <circle cx="10" cy="10" r={r} fill={fill} stroke={stroke} strokeWidth="3" strokeDasharray={dashed ? "3 2.5" : undefined} />
      </svg>
      {label}
    </li>
  );
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-text-2" aria-label="Stations">
        {item("var(--ink)", "var(--ink)", false, "Mastered")}
        {item("var(--surface)", "var(--ink)", false, "Learning")}
        {item("var(--surface)", "var(--amber)", true, "Fading: review due")}
        {item("var(--surface)", "var(--muted)", true, "Not connected yet")}
        {item("var(--surface)", "var(--ink)", false, "Interchange: 3+ links", 8)}
      </ul>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-text-2" aria-label="Lines">
        {Object.values(LINK_LINES).map((l) => (
          <li key={l.name} className="flex items-center gap-2">
            <span aria-hidden className="h-1.5 w-6 rounded-full" style={{ background: l.color }} />
            {l.name}
          </li>
        ))}
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-6 border-t-[3px] border-dashed border-text-2" />
          Lin&apos;s guess (not explained yet)
        </li>
      </ul>
    </div>
  );
}
