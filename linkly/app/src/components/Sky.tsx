"use client";
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { isGhost, type Notebook } from "@/lib/types";
import { conceptMastery, isDue, linkMastery, LIT_THRESHOLD } from "@/lib/srs";
import { cn } from "@/lib/util";

const CELL_W = 320;
const CELL_H = 270;
const REGION_W = 270;
const REGION_H = 180;
const PAD_X = 25;
const PAD_Y = 22;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

interface StarModel {
  key: string;
  nbId: string;
  mapId: string;
  conceptId: string;
  label: string;
  mapTitle: string;
  x: number;
  y: number;
  r: number;
  mastery: number;
  opacity: number;
  lit: boolean;
  fading: boolean;
  connected: boolean;
  dur: number;
  delay: number;
}

interface LineModel {
  key: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  opacity: number;
  due: boolean;
}

interface ConstellationModel {
  nb: Notebook;
  cx: number;
  cy: number;
  stars: StarModel[];
  lines: LineModel[];
  lit: number;
  total: number;
}

/** A notebook's maps each start near (0,0); spread them in a grid so their stars don't pile up. */
function mapOffsets(nb: Notebook): Map<string, { dx: number; dy: number }> {
  const maps = nb.maps.filter((m) => m.concepts.length);
  const cols = Math.ceil(Math.sqrt(maps.length));
  const boxes = maps.map((m) => {
    const xs = m.concepts.map((c) => c.x);
    const ys = m.concepts.map((c) => c.y);
    return { m, minX: Math.min(...xs), minY: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  });
  const cellW = Math.max(...boxes.map((b) => b.w), 1) + 320;
  const cellH = Math.max(...boxes.map((b) => b.h), 1) + 240;
  return new Map(boxes.map((b, i) => [b.m.id, { dx: (i % cols) * cellW - b.minX, dy: Math.floor(i / cols) * cellH - b.minY }]));
}

function buildLayout(notebooks: Notebook[]) {
  const now = new Date();
  const withConcepts = notebooks.filter((nb) => nb.maps.some((m) => m.concepts.length > 0));
  const n = withConcepts.length;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(n / cols));
  const order = [...withConcepts].sort((a, b) => hashStr(a.id) - hashStr(b.id) || a.id.localeCompare(b.id));

  const constellations: ConstellationModel[] = order.map((nb, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    // A lone constellation sits centered in a 2-cell-wide sky so it isn't blown up.
    const ox = n === 1 ? (2 * CELL_W - REGION_W) / 2 : col * CELL_W + (CELL_W - REGION_W) / 2;
    const oy = row * CELL_H + 14;
    const shift = mapOffsets(nb);
    const at = (mapId: string, c: { x: number; y: number }) => ({ x: c.x + (shift.get(mapId)?.dx ?? 0), y: c.y + (shift.get(mapId)?.dy ?? 0) });
    const all = nb.maps.flatMap((m) => m.concepts.map((c) => at(m.id, c)));
    const minX = Math.min(...all.map((c) => c.x));
    const maxX = Math.max(...all.map((c) => c.x));
    const minY = Math.min(...all.map((c) => c.y));
    const maxY = Math.max(...all.map((c) => c.y));
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    // keep aspect ratio so the shape of the student's map is preserved
    const scale = Math.min((REGION_W - PAD_X * 2) / spanX, (REGION_H - PAD_Y * 2) / spanY);
    const offX = (REGION_W - spanX * scale) / 2;
    const offY = (REGION_H - spanY * scale) / 2;
    const stars: StarModel[] = [];
    const lines: LineModel[] = [];
    for (const m of nb.maps) {
      const pos = new Map<string, { x: number; y: number }>();
      for (const c of m.concepts) {
        const pt = at(m.id, c);
        const x = ox + offX + (pt.x - minX) * scale;
        const y = oy + offY + (pt.y - minY) * scale;
        pos.set(c.id, { x, y });
        const touching = m.links.filter((l) => !isGhost(l) && (l.source === c.id || l.target === c.id));
        const mastery = conceptMastery(m, c.id, now);
        const connected = touching.length > 0;
        const fading = touching.some((l) => isDue(l.card, now));
        const lit = connected && mastery >= LIT_THRESHOLD;
        const rnd = mulberry(hashStr(`${nb.id}:${m.id}:${c.id}`));
        stars.push({
          key: `${nb.id}:${m.id}:${c.id}`,
          nbId: nb.id,
          mapId: m.id,
          conceptId: c.id,
          label: c.label,
          mapTitle: m.title,
          x: r2(x),
          y: r2(y),
          r: connected ? r2(Math.min(6, 2.5 + touching.length * 0.7)) : 2.4,
          mastery,
          opacity: connected ? r2(Math.max(0.18, 0.25 + 0.75 * mastery)) : 0.6,
          lit,
          fading,
          connected,
          dur: r2(2.6 + rnd() * 3.4),
          delay: r2(rnd() * 3),
        });
      }
      for (const l of m.links) {
        if (isGhost(l)) continue;
        const a = pos.get(l.source);
        const b = pos.get(l.target);
        if (!a || !b) continue;
        lines.push({
          key: `${nb.id}:${m.id}:${l.id}`,
          x1: r2(a.x),
          y1: r2(a.y),
          x2: r2(b.x),
          y2: r2(b.y),
          opacity: r2(0.15 + 0.6 * linkMastery(l, now)),
          due: isDue(l.card, now),
        });
      }
    }
    return {
      nb,
      cx: ox + REGION_W / 2,
      cy: oy + REGION_H + 22,
      stars,
      lines,
      lit: stars.filter((s) => s.lit).length,
      total: stars.length,
    };
  });

  return { constellations, cols, rows, width: Math.max(2, cols) * CELL_W, height: rows * CELL_H };
}

const EMPTY_W = 640;
const EMPTY_H = 360;

function bgStars(w: number, h: number, count = 60) {
  const rnd = mulberry(hashStr(`bg:${Math.round(w)}x${Math.round(h)}`));
  return Array.from({ length: count }, (_, i) => ({
    i,
    x: r2(rnd() * w),
    y: r2(rnd() * h),
    r: r2(0.5 + rnd() * 0.9),
    o: r2(0.2 + rnd() * 0.45),
    dur: r2(3 + rnd() * 5),
    delay: r2(rnd() * 4),
  }));
}

function starLabel(s: StarModel): string {
  if (!s.connected) return `${s.label} — not connected yet — in ${s.mapTitle}`;
  const pct = Math.round(s.mastery * 100);
  return `${s.label} — ${pct}% mastered${s.fading ? ", fading" : ""} — in ${s.mapTitle}`;
}

export function Sky({
  notebooks,
  onStarClick,
  compact = false,
  className,
}: {
  notebooks: Notebook[];
  onStarClick?: (nbId: string, mapId: string, conceptId: string) => void;
  compact?: boolean;
  className?: string;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const layout = useMemo(() => buildLayout(notebooks), [notebooks]);
  const [active, setActive] = useState<string | null>(null);

  const empty = layout.constellations.length === 0;
  // compact view: crop to a calm 16:9-ish box
  const width = empty ? EMPTY_W : layout.width;
  const height = empty ? EMPTY_H : layout.height;
  const decor = useMemo(() => bgStars(width, height), [width, height]);

  const interactive = !compact && !!onStarClick;
  const activeStar = active ? layout.constellations.flatMap((c) => c.stars).find((s) => s.key === active) : undefined;

  function onKey(e: KeyboardEvent, s: StarModel) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onStarClick?.(s.nbId, s.mapId, s.conceptId);
    }
  }

  const bgId = `${uid}bg`;
  const glowId = `${uid}glow`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      preserveAspectRatio="xMidYMid meet"
      className={cn("block rounded-[inherit]", compact && "aspect-[16/9] h-auto", className)}
      aria-hidden={compact ? true : undefined}
      role={compact ? undefined : "group"}
      aria-label={compact ? undefined : "Your sky: each notebook is a constellation and each concept is a star"}
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="30%" r="90%">
          <stop offset="0%" stopColor="#1b2a49" />
          <stop offset="100%" stopColor="#0e1830" />
        </radialGradient>
        <filter id={glowId} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3.2" />
        </filter>
      </defs>
      <rect width={width} height={height} fill={`url(#${bgId})`} />

      {decor.map((d) => (
        <circle
          key={d.i}
          cx={d.x}
          cy={d.y}
          r={d.r}
          fill="#f7e9d2"
          opacity={d.o}
          style={{ ["--star-o" as string]: d.o, animation: `twinkle ${d.dur}s ease-in-out ${d.delay}s infinite` }}
        />
      ))}

      {empty && (
        <text
          x={width / 2}
          y={height / 2}
          textAnchor="middle"
          fill="#f7e9d2"
          fontSize={20}
          className="font-display"
        >
          Your sky is empty. Connect ideas to light your first stars.
        </text>
      )}

      {layout.constellations.map((c) => (
        <g key={c.nb.id}>
          {c.lines.map((l) => (
            <line
              key={l.key}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="#f7e9d2"
              strokeOpacity={l.opacity}
              strokeWidth={1}
              strokeLinecap="round"
            />
          ))}
          {c.stars.map((s) => {
            const fill = s.lit ? "#f2b84b" : s.connected ? "#f7e9d2" : "#9aa3b5";
            const body = (
              <>
                {s.lit && <circle cx={s.x} cy={s.y} r={s.r * 2.2} fill="#f2b84b" opacity={0.55} filter={`url(#${glowId})`} />}
                {!s.connected && <circle cx={s.x} cy={s.y} r={s.r + 3} fill="none" stroke="#9aa3b5" strokeOpacity={0.45} strokeWidth={0.8} />}
                {s.fading && (
                  <circle
                    cx={s.x}
                    cy={s.y}
                    r={s.r + 4.5}
                    fill="none"
                    stroke="#f7e9d2"
                    strokeOpacity={0.55}
                    strokeWidth={1}
                    strokeDasharray="2 2.5"
                  />
                )}
                <circle
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                  fill={fill}
                  opacity={s.opacity}
                  style={{ ["--star-o" as string]: s.opacity, animation: `twinkle ${s.dur}s ease-in-out ${s.delay}s infinite` }}
                />
              </>
            );
            if (compact || !interactive) {
              return <g key={s.key}>{body}</g>;
            }
            return (
              <g
                key={s.key}
                role="button"
                tabIndex={0}
                aria-label={starLabel(s)}
                className="sky-star cursor-pointer outline-none"
                onClick={() => onStarClick?.(s.nbId, s.mapId, s.conceptId)}
                onKeyDown={(e) => onKey(e, s)}
                onMouseEnter={() => setActive(s.key)}
                onMouseLeave={() => setActive((k) => (k === s.key ? null : k))}
                onFocus={() => setActive(s.key)}
                onBlur={() => setActive((k) => (k === s.key ? null : k))}
              >
                {/* larger invisible hit area */}
                <circle cx={s.x} cy={s.y} r={Math.max(12, s.r + 7)} fill="transparent" />
                {body}
                {active === s.key && (
                  <circle cx={s.x} cy={s.y} r={s.r + 8} fill="none" stroke="#f2b84b" strokeWidth={2} />
                )}
              </g>
            );
          })}
          {!compact && (
            <text
              x={c.cx}
              y={c.cy}
              textAnchor="middle"
              fill="#f7e9d2"
              fontSize={13}
              fontWeight={600}
              className="font-display"
            >
              {c.nb.title.length > 32 ? `${c.nb.title.slice(0, 31)}…` : c.nb.title}
              <tspan fill="#f2b84b" fontSize={11} dx={6}>
                {c.lit}/{c.total} lit
              </tspan>
            </text>
          )}
        </g>
      ))}

      {!compact && activeStar && (
        <g pointerEvents="none">
          {(() => {
            const text = activeStar.label.length > 30 ? `${activeStar.label.slice(0, 29)}…` : activeStar.label;
            const sub = activeStar.connected
              ? `${Math.round(activeStar.mastery * 100)}%${activeStar.fading ? " · fading" : ""}`
              : "not connected yet";
            const w = Math.max(text.length * 6.6, sub.length * 5.6) + 18;
            const x = Math.min(Math.max(activeStar.x, w / 2 + 4), width - w / 2 - 4);
            const above = activeStar.y > 50;
            const y = above ? activeStar.y - activeStar.r - 14 - 34 : activeStar.y + activeStar.r + 14;
            return (
              <>
                <rect x={x - w / 2} y={y} width={w} height={34} rx={8} fill="#0a1224" fillOpacity={0.94} stroke="#f7e9d2" strokeOpacity={0.25} />
                <text x={x} y={y + 14} textAnchor="middle" fontSize={11} fontWeight={700} fill="#f7e9d2">
                  {text}
                </text>
                <text x={x} y={y + 27} textAnchor="middle" fontSize={9.5} fill="#f2b84b">
                  {sub}
                </text>
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
}
