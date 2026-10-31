"use client";
// A read-only picture of the concept map that lights up one link at a time.
import { useId, useMemo } from "react";
import { isGhost, type ConceptMap } from "@/lib/types";

const NODE_H = 46;
const nodeW = (label: string) => Math.min(220, Math.max(96, label.length * 9.5 + 32));

/** Where the line from a box's center toward (tx, ty) leaves the box. */
function edgePoint(cx: number, cy: number, w: number, h: number, tx: number, ty: number) {
  const dx = tx - cx;
  const dy = ty - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const s = Math.min(Math.abs(w / 2 / (dx || 1e-6)), Math.abs(h / 2 / (dy || 1e-6)));
  return { x: cx + dx * s, y: cy + dy * s };
}

export function WalkMap({ map, current, visited, className }: { map: ConceptMap; current: string | null; visited: Set<string>; className?: string }) {
  const arrow = `wm${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const nodes = useMemo(
    () => map.concepts.map((c) => ({ id: c.id, label: c.label, w: nodeW(c.label), cx: c.x + nodeW(c.label) / 2, cy: c.y + NODE_H / 2 })),
    [map.concepts],
  );
  const pad = 24;
  const minX = Math.min(...nodes.map((n) => n.cx - n.w / 2)) - pad;
  const minY = Math.min(...nodes.map((n) => n.cy - NODE_H / 2)) - pad;
  const maxX = Math.max(...nodes.map((n) => n.cx + n.w / 2)) + pad;
  const maxY = Math.max(...nodes.map((n) => n.cy + NODE_H / 2)) + pad;
  const cur = map.links.find((l) => l.id === current);
  const active = new Set(cur ? [cur.source, cur.target] : []);
  const seenNodes = new Set(map.links.filter((l) => visited.has(l.id)).flatMap((l) => [l.source, l.target]));
  const byId = new Map(nodes.map((n) => [n.id, n]));

  if (!nodes.length) return null;
  return (
    <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} className={className} role="img" aria-label={`Map of ${map.title}`}>
      <defs>
        <marker id={`${arrow}c`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--primary)" />
        </marker>
        <marker id={`${arrow}s`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="var(--diagram-line)" />
        </marker>
      </defs>
      {map.links.map((l) => {
        const a = byId.get(l.source);
        const b = byId.get(l.target);
        if (!a || !b) return null;
        const p1 = edgePoint(a.cx, a.cy, a.w + 8, NODE_H + 8, b.cx, b.cy);
        const p2 = edgePoint(b.cx, b.cy, b.w + 14, NODE_H + 14, a.cx, a.cy);
        const isCur = l.id === current;
        const seen = visited.has(l.id);
        return (
          <line
            key={l.id}
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={isCur ? "var(--primary)" : seen ? "var(--ink)" : "var(--border)"}
            strokeWidth={isCur ? 8 : 5}
            strokeDasharray={!isCur && !seen ? "8 8" : isGhost(l) && !isCur ? "10 6" : undefined}
            strokeLinecap="round"
            markerEnd={isCur ? `url(#${arrow}c)` : seen ? `url(#${arrow}s)` : undefined}
            className={isCur ? "walk-current" : undefined}
          />
        );
      })}
      {nodes.map((n) => {
        const on = active.has(n.id);
        const dim = !on && !seenNodes.has(n.id);
        return (
          <g key={n.id} opacity={dim ? 0.45 : 1}>
            <rect
              x={n.cx - n.w / 2}
              y={n.cy - NODE_H / 2}
              width={n.w}
              height={NODE_H}
              rx={6}
              fill={on ? "var(--primary-soft)" : "var(--surface)"}
              stroke={on ? "var(--primary)" : seenNodes.has(n.id) ? "var(--ink)" : "var(--border)"}
              strokeWidth={on ? 5 : 3}
            />
            <text x={n.cx} y={n.cy + 6} textAnchor="middle" fontSize={17} fontWeight={800} fill="var(--text)">
              {n.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
