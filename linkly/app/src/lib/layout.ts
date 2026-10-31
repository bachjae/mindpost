// Automatic map layout: linked concepts pull together, all concepts push apart,
// then overlapping boxes are nudged apart. Deterministic, so the same map always looks the same.
import type { ConceptMap } from "./types";

const NODE_W = 190; // roughly a concept box plus breathing room
const NODE_H = 90;

function seeded(n: number) {
  let a = n >>> 0 || 1;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

export function autoLayout(ids: string[], edges: { source: string; target: string }[]): Map<string, { x: number; y: number }> {
  const n = ids.length;
  const out = new Map<string, { x: number; y: number }>();
  if (!n) return out;
  if (n === 1) {
    out.set(ids[0], { x: 40, y: 40 });
    return out;
  }
  const index = new Map(ids.map((id, i) => [id, i]));
  const E = edges.map((e) => [index.get(e.source), index.get(e.target)]).filter((e): e is [number, number] => e[0] !== undefined && e[1] !== undefined && e[0] !== e[1]);
  const rand = seeded(n * 7919 + E.length);
  const degree = ids.map((_, i) => E.filter(([a, b]) => a === i || b === i).length);
  // Start on a wide ellipse (screens are wider than tall).
  const pos = ids.map((_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: Math.cos(a) * 300 + rand() * 20, y: Math.sin(a) * 180 + rand() * 20 };
  });
  const k = Math.sqrt((900 * 560) / n) * 0.7; // ideal distance
  let temp = 120;
  for (let it = 0; it < 350; it++) {
    const disp = pos.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = pos[i].x - pos[j].x;
        let dy = (pos[i].y - pos[j].y) * 1.6; // boxes are wide: treat vertical gaps as bigger
        let d = Math.hypot(dx, dy);
        if (d < 0.01) {
          dx = rand() - 0.5;
          dy = rand() - 0.5;
          d = 0.5;
        }
        // Far-apart boxes stop pushing, so loose concepts don't drift off the map.
        if (d > 3 * k) continue;
        const f = (k * k) / d;
        disp[i].x += (dx / d) * f;
        disp[i].y += (dy / d) * f;
        disp[j].x -= (dx / d) * f;
        disp[j].y -= (dy / d) * f;
      }
    }
    for (const [a, b] of E) {
      const dx = pos[a].x - pos[b].x;
      const dy = pos[a].y - pos[b].y;
      const d = Math.max(0.01, Math.hypot(dx, dy));
      const f = (d * d) / k;
      disp[a].x -= (dx / d) * f;
      disp[a].y -= (dy / d) * f;
      disp[b].x += (dx / d) * f;
      disp[b].y += (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      // Pull to the middle keeps unlinked concepts close (they have no links holding them in).
      const g = degree[i] ? 1 : 2.5;
      disp[i].x -= pos[i].x * 0.08 * g;
      disp[i].y -= pos[i].y * 0.14 * g;
      const d = Math.max(0.01, Math.hypot(disp[i].x, disp[i].y));
      pos[i].x += (disp[i].x / d) * Math.min(d, temp);
      pos[i].y += (disp[i].y / d) * Math.min(d, temp);
    }
    temp = Math.max(2, temp * 0.985);
  }
  // Push apart any boxes that still overlap.
  for (let pass = 0; pass < 60; pass++) {
    let moved = false;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = pos[j].x - pos[i].x;
        const dy = pos[j].y - pos[i].y;
        const ox = NODE_W - Math.abs(dx);
        const oy = NODE_H - Math.abs(dy);
        if (ox > 0 && oy > 0) {
          moved = true;
          if (ox / NODE_W < oy / NODE_H) {
            const s = (dx >= 0 ? 1 : -1) * (ox / 2 + 1);
            pos[i].x -= s;
            pos[j].x += s;
          } else {
            const s = (dy >= 0 ? 1 : -1) * (oy / 2 + 1);
            pos[i].y -= s;
            pos[j].y += s;
          }
        }
      }
    }
    if (!moved) break;
  }
  const minX = Math.min(...pos.map((p) => p.x));
  const minY = Math.min(...pos.map((p) => p.y));
  ids.forEach((id, i) => out.set(id, { x: Math.round(pos[i].x - minX + 40), y: Math.round(pos[i].y - minY + 40) }));
  return out;
}

/** Re-arrange a map's concepts so linked ideas sit near each other. */
export function tidyMap(map: ConceptMap): ConceptMap {
  const pos = autoLayout(
    map.concepts.map((c) => c.id),
    map.links,
  );
  return { ...map, concepts: map.concepts.map((c) => ({ ...c, ...(pos.get(c.id) ?? {}) })) };
}
