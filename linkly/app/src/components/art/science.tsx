"use client";
// More pictures the app draws itself, so a topic at any level gets an exact figure:
// - chart: bar, histogram, line, scatter and pie charts from real data (statistics, economics, lab results, surveys).
// - network: nodes and links (graph theory, trees and heaps, state machines, Markov chains, neural nets, food webs).
// - circuit: schematics with standard symbols (series and parallel circuits up to RC/RL and diode circuits).
// - atom: a Bohr model worked out from the element (protons, neutrons, electrons per shell).
// - punnett: a Punnett square worked out from the cross, with genotype and phenotype ratios.
// References: Vega-Lite and Chart.js (chart anatomy: nice ticks, grouped bars, legends), d3-force and
// Reingold-Tilford (graph and tree layout), CircuiTikZ (symbol shapes and proportions).
import type { ReactNode } from "react";
import { compile } from "@/lib/visual/expr";
import { ELEMENTS, MASS, NAMES, punnett, shells } from "@/lib/visual/chem";
import type { Visual } from "@/lib/types";
import type { ArtMap, PlateEntry, PlateFit } from "./plates";
import { entry, fmt, norm, plateOf, ticks, type Idea } from "./vkit";

type Mark = Visual["marks"][number];
const FILL = ["visual-f0", "visual-f1", "visual-f2", "visual-f3", "visual-f4", "visual-f5"];
const STROKE = ["visual-c1", "visual-c2", "visual-c3", "visual-c4", "visual-c5", "visual-c6"];
const tone = (k: number) => (k % 6) + 1;
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// ---------------------------------------------------------------- chart

export function chartFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const marks = v.marks.filter((m) => Number.isFinite(m.y));
  if (marks.length < 2) return null;
  const style = norm(v.style || "bar");
  if (style === "pie") return pieFit(v, marks, title, ideas);
  const series = [...new Set(marks.map((m) => m.series.trim()))];
  const many = series.length > 1;
  const xy = style === "line" || style === "scatter";
  const W = 640;
  const H = 400;
  const L = v.axes[1]?.trim() ? 66 : 50;
  const T = 16;
  const R = many ? 150 : 18;
  const cats = [...new Set(marks.map((m) => m.label.trim()))];
  const longCat = Math.max(...cats.map((c) => c.length));
  const tilt = !xy && cats.length * Math.min(longCat, 14) * 6.4 > W - L - R;
  const B = (v.axes[0]?.trim() ? 22 : 0) + (tilt ? 64 : 30);
  const fns = (v.fns ?? []).map((f) => ({ ...f, f: compile(f.expr) })).filter((f) => !!f.f);

  let [x0, x1] = [0, 1];
  if (xy) {
    const xs = marks.map((m) => m.x);
    [x0, x1] = v.x.length === 2 && v.x[1] > v.x[0] ? v.x : [Math.min(...xs), Math.max(...xs)];
    if (!(x1 > x0)) [x0, x1] = [x0 - 1, x0 + 1];
    if (v.x.length !== 2) {
      const pad = (x1 - x0) * 0.06;
      x0 -= pad;
      x1 += pad;
    }
  }
  const ys = marks.map((m) => m.y);
  let [y0, y1] = v.y.length === 2 && v.y[1] > v.y[0] ? v.y : [Math.min(0, ...ys), Math.max(...ys)];
  if (v.y.length !== 2) {
    if (xy && Math.min(...ys) > 0 && Math.min(...ys) > (Math.max(...ys) - Math.min(...ys)) * 1.5) y0 = Math.min(...ys);
    const span = y1 - y0 || Math.abs(y1) || 1;
    y1 += span * 0.1;
    if (y0 < 0 || xy) y0 -= span * (xy ? 0.08 : 0.1);
  }
  const ty = ticks(y0, y1, 5);
  if (v.y.length !== 2 && ty.length) [y0, y1] = [Math.min(y0, ty[0]), Math.max(y1, ty[ty.length - 1])];
  const py = (y: number) => T + ((y1 - y) / (y1 - y0)) * (H - T - B);
  const px = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  const shapes: (mm: ArtMap) => ReactNode[] = () => [];
  const draw: ((mm: ArtMap) => ReactNode)[] = [];
  const catText: { x: number; t: string }[] = [];

  if (!xy) {
    // Bars: one group per category, one bar per series.
    const slot = (W - L - R) / cats.length;
    const hist = style === "histogram";
    const gw = slot * (hist ? 1 : 0.72);
    const bw = gw / series.length;
    const zero = py(Math.max(y0, Math.min(y1, 0)));
    const showValues = marks.length <= 14;
    cats.forEach((c, ci) => {
      catText.push({ x: L + slot * (ci + 0.5), t: c });
      series.forEach((s, si) => {
        const m = marks.find((m) => m.label.trim() === c && m.series.trim() === s);
        if (!m) return;
        const x = L + slot * ci + (slot - gw) / 2 + bw * si;
        const top = py(m.y);
        const y = Math.min(top, zero);
        const h = Math.abs(zero - top);
        for (let k = 0; k <= 6; k++) ink.push([x + (bw * k) / 6, top]);
        for (let k = 0; k <= 8; k++) ink.push([x + bw / 2, y + (h * k) / 8]);
        draw.push((mm) => (
          <g key={`b${ci}-${si}`}>
            <rect x={mm.x(x + (hist ? 0 : 1))} y={mm.y(y)} width={Math.max(1, (bw - (hist ? 0 : 2)) * mm.s)} height={Math.max(1, h * mm.s)} rx={hist ? 0 : 3 * mm.s} className={FILL[many ? si % 6 : 0]} strokeWidth={hist ? 1 : 0} />
            {showValues && (
              <text x={mm.x(x + bw / 2)} y={mm.y(m.y >= 0 ? top - 6 : top + 14)} textAnchor="middle" fontSize="11" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
                {fmt(m.y)}
              </text>
            )}
          </g>
        ));
        if (m.detail.trim() && !many) entries.push(entry(`m${ci}`, m.label, m.detail, x + bw / 2, top, ideas));
      });
    });
  } else {
    // Lines and points.
    series.forEach((s, si) => {
      const pts = marks.filter((m) => m.series.trim() === s).sort((a, b) => (style === "line" ? a.x - b.x : 0));
      const cls = STROKE[many ? si % 6 : 0];
      if (style === "line") {
        const d = pts.map((p, i) => `${i ? "L" : "M"}${px(p.x)} ${py(p.y)}`).join("");
        pts.forEach((p, i) => {
          if (!i) return;
          const q = pts[i - 1];
          for (let k = 0; k <= 10; k++) ink.push([px(q.x) + ((px(p.x) - px(q.x)) * k) / 10, py(q.y) + ((py(p.y) - py(q.y)) * k) / 10]);
        });
        draw.push((mm) => <path key={`l${si}`} d={d} transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`} fill="none" className={cls} strokeWidth={2.25 / mm.s} strokeLinejoin="round" />);
      }
      pts.forEach((p) => ink.push([px(p.x), py(p.y)]));
      draw.push((mm) => (
        <g key={`p${si}`}>
          {pts.map((p, i) => (
            <circle key={i} cx={mm.x(px(p.x))} cy={mm.y(py(p.y))} r={style === "line" ? 3.25 : 4.25} className={`${cls} ${style === "scatter" ? FILL[many ? si % 6 : 0] : "visual-dotfill"}`} strokeWidth="1.5" fillOpacity={style === "scatter" ? 0.8 : 1} />
          ))}
        </g>
      ));
      if (many) {
        const last = pts[pts.length - 1];
        if (!last) return;
      }
      pts.forEach((p, i) => p.detail.trim() && entries.push(entry(`m${si}-${i}`, p.label, p.detail, px(p.x), py(p.y), ideas)));
    });
    // A trend line or model curve over the data.
    fns.forEach((f, k) => {
      const N = 160;
      let d = "";
      let pen = false;
      for (let i = 0; i <= N; i++) {
        const x = x0 + ((x1 - x0) * i) / N;
        const y = f.f!(x);
        if (!Number.isFinite(y) || y < y0 || y > y1) {
          pen = false;
          continue;
        }
        d += `${pen ? "L" : "M"}${px(x).toFixed(1)} ${py(y).toFixed(1)}`;
        if (i % 3 === 0) ink.push([px(x), py(y)]);
        pen = true;
      }
      draw.push((mm) => <path key={`f${k}`} d={d} transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`} fill="none" className="visual-dash" strokeDasharray={`${6 / mm.s} ${4 / mm.s}`} strokeWidth={1.75 / mm.s} />);
      const at = x0 + (x1 - x0) * 0.82;
      const y = f.f!(at);
      if (Number.isFinite(y) && y > y0 && y < y1) entries.push(entry(`f${k}`, f.label.trim() || f.expr, f.detail || f.expr, px(at), py(y), ideas, true));
    });
  }
  // The legend, when there is more than one series: each name is a part you can tap.
  if (many)
    series.forEach((s, si) => {
      const lx = W - R + 22;
      const ly = T + 14 + si * 26;
      draw.push((mm) => <rect key={`k${si}`} x={mm.x(lx) - 14} y={mm.y(ly) - 5} width="10" height="10" rx="2.5" className={FILL[si % 6]} />);
      const first = marks.find((m) => m.series.trim() === s);
      entries.push(entry(`s${si}`, s || "Series", ideas.find((i) => norm(i.label) === norm(s))?.detail || first?.detail || "", lx, ly, ideas, true, tone(si)));
    });

  const tx = xy ? ticks(x0, x1, 7) : [];
  const art = (mm: ArtMap) => {
    const X = mm.x;
    const Y = mm.y;
    return (
      <g>
        {ty.map((t) => (
          <line key={`gy${t}`} x1={X(L)} x2={X(W - R)} y1={Y(py(t))} y2={Y(py(t))} className="visual-grid" strokeWidth="1" />
        ))}
        {tx.map((t) => (
          <line key={`gx${t}`} x1={X(px(t))} x2={X(px(t))} y1={Y(T)} y2={Y(H - B)} className="visual-grid" strokeWidth="1" />
        ))}
        {ty.map((t) => (
          <text key={`ty${t}`} x={X(L) - 8} y={Y(py(t))} textAnchor="end" dominantBaseline="central" fontSize="11" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
            {fmt(t)}
          </text>
        ))}
        {tx.map((t) => (
          <text key={`tx${t}`} x={X(px(t))} y={Y(H - B) + 16} textAnchor="middle" fontSize="11" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
            {fmt(t)}
          </text>
        ))}
        {draw.map((f) => f(mm))}
        {shapes(mm)}
        <line x1={X(L)} x2={X(W - R)} y1={Y(py(Math.max(y0, Math.min(y1, 0))))} y2={Y(py(Math.max(y0, Math.min(y1, 0))))} className="visual-axis" strokeWidth="1.25" />
        {catText.map((c, i) =>
          tilt ? (
            <text key={`c${i}`} x={X(c.x)} y={Y(H - B) + 12} textAnchor="end" fontSize="11.5" className="visual-ink-fill" transform={`rotate(-35 ${X(c.x)} ${Y(H - B) + 12})`}>
              {clip(c.t, 18)}
            </text>
          ) : (
            <text key={`c${i}`} x={X(c.x)} y={Y(H - B) + 17} textAnchor="middle" fontSize="11.5" className="visual-ink-fill">
              {clip(c.t, 16)}
            </text>
          ),
        )}
        {v.axes[0]?.trim() && (
          <text x={X(L + (W - L - R) / 2)} y={Y(H) - 4} textAnchor="middle" fontSize="12" className="visual-tick">
            {v.axes[0]}
          </text>
        )}
        {v.axes[1]?.trim() && (
          <text x={X(12)} y={Y(T + (H - T - B) / 2)} textAnchor="middle" dominantBaseline="central" fontSize="12" className="visual-tick" transform={`rotate(-90 ${X(12)} ${Y(T + (H - T - B) / 2)})`}>
            {v.axes[1]}
          </text>
        )}
      </g>
    );
  };
  return { plate: { ...plateOf("chart", title, [0, 0, W, H], "", art), ink }, entries };
}

function pieFit(v: Visual, marks: Mark[], title: string, ideas: Idea[]): PlateFit | null {
  const parts = marks.filter((m) => m.y > 0);
  const total = parts.reduce((s, m) => s + m.y, 0);
  if (parts.length < 2 || !(total > 0)) return null;
  const W = 560;
  const H = 400;
  const cx = W / 2;
  const cy = H / 2;
  const r = 150;
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  let a = -Math.PI / 2;
  const slices = parts.map((m, i) => {
    const sweep = (m.y / total) * 2 * Math.PI;
    const s = { m, a0: a, a1: a + sweep, i };
    a += sweep;
    const mid = s.a0 + sweep / 2;
    for (let k = 0; k <= 24; k++) ink.push([cx + Math.cos(s.a0 + (sweep * k) / 24) * r, cy + Math.sin(s.a0 + (sweep * k) / 24) * r]);
    for (let k = 0; k <= 12; k++) ink.push([cx + Math.cos(mid) * (r * k) / 12, cy + Math.sin(mid) * (r * k) / 12]);
    entries.push(entry(`m${i}`, m.label, m.detail || `${fmt(m.y)} of ${fmt(total)} (${Math.round((m.y / total) * 100)}%)`, cx + Math.cos(mid) * r, cy + Math.sin(mid) * r, ideas, true, tone(i)));
    return s;
  });
  const art = (mm: ArtMap) => (
    <g>
      {slices.map((s) => {
        const big = s.a1 - s.a0 > Math.PI ? 1 : 0;
        const p = (t: number, rr: number) => `${mm.x(cx + Math.cos(t) * rr)} ${mm.y(cy + Math.sin(t) * rr)}`;
        const mid = (s.a0 + s.a1) / 2;
        const pct = Math.round((s.m.y / total) * 100);
        return (
          <g key={s.i}>
            <path d={`M${mm.x(cx)} ${mm.y(cy)}L${p(s.a0, r)}A${r * mm.s} ${r * mm.s} 0 ${big} 1 ${p(s.a1, r)}Z`} className={FILL[s.i % 6]} strokeWidth="2" style={{ stroke: "var(--surface)" }} />
            {pct >= 6 && (
              <text x={mm.x(cx + Math.cos(mid) * r * 0.62)} y={mm.y(cy + Math.sin(mid) * r * 0.62)} textAnchor="middle" dominantBaseline="central" fontSize="12.5" fontWeight="600" className="visual-onfill" style={{ fontVariantNumeric: "tabular-nums" }}>
                {pct}%
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
  return { plate: { ...plateOf("chart", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- network

type P = { x: number; y: number };

/** Positions for the nodes, in a unit-ish space; the caller scales them to fit. */
function layoutNetwork(names: string[], links: { a: number; b: number; dir: boolean }[], style: string, layer: string[]): P[] {
  const n = names.length;
  const nb: number[][] = names.map(() => []);
  links.forEach((l) => {
    if (l.a === l.b) return;
    nb[l.a].push(l.b);
    if (!l.dir) nb[l.b].push(l.a);
  });
  if (style === "cycle") return names.map((_, i) => ({ x: Math.cos((i / n) * 2 * Math.PI - Math.PI / 2), y: Math.sin((i / n) * 2 * Math.PI - Math.PI / 2) }));
  if (style === "layers") {
    const groups = [...new Set(layer)];
    return names.map((_, i) => {
      const g = groups.indexOf(layer[i]);
      const col = names.map((_, j) => j).filter((j) => layer[j] === layer[i]);
      const k = col.indexOf(i);
      return { x: g * 1.6, y: (k - (col.length - 1) / 2) * 1 };
    });
  }
  if (style === "tree") {
    // Root: the first node nobody points to. Children: in the order the links give them.
    const into = new Set(links.filter((l) => l.dir).map((l) => l.b));
    const root = names.findIndex((_, i) => !into.has(i));
    const kids: number[][] = names.map(() => []);
    const seen = new Set([root < 0 ? 0 : root]);
    const order = [root < 0 ? 0 : root];
    for (let q = 0; q < order.length; q++) {
      const u = order[q];
      const next = links.filter((l) => l.a === u || (!l.dir && l.b === u)).map((l) => (l.a === u ? l.b : l.a));
      for (const w of next)
        if (!seen.has(w)) {
          seen.add(w);
          kids[u].push(w);
          order.push(w);
        }
    }
    const pos: P[] = names.map(() => ({ x: 0, y: 0 }));
    let leaf = 0;
    const place = (u: number, d: number) => {
      pos[u].y = d;
      if (!kids[u].length) pos[u].x = leaf++;
      else {
        kids[u].forEach((w) => place(w, d + 1));
        pos[u].x = (pos[kids[u][0]].x + pos[kids[u][kids[u].length - 1]].x) / 2;
      }
    };
    place(order[0], 0);
    // Anything not reached hangs on at the right.
    names.forEach((_, i) => {
      if (!seen.has(i)) pos[i] = { x: leaf++, y: 0 };
    });
    return pos.map((p) => ({ x: p.x, y: p.y * 1.1 }));
  }
  // Force layout (Fruchterman-Reingold), started from a circle so the result is the same every time.
  const pos = names.map((_, i) => ({ x: Math.cos((i / n) * 2 * Math.PI) * 2, y: Math.sin((i / n) * 2 * Math.PI) * 2 }));
  const k = 1.4;
  for (let it = 0; it < 400; it++) {
    const t = 0.25 * (1 - it / 400) + 0.01;
    const d = pos.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const dx = pos[i].x - pos[j].x;
        const dy = pos[i].y - pos[j].y;
        const r = Math.max(0.05, Math.hypot(dx, dy));
        d[i].x += (dx / r) * ((k * k) / r);
        d[i].y += (dy / r) * ((k * k) / r);
      }
    links.forEach((l) => {
      if (l.a === l.b) return;
      const dx = pos[l.a].x - pos[l.b].x;
      const dy = pos[l.a].y - pos[l.b].y;
      const r = Math.max(0.05, Math.hypot(dx, dy));
      const f = (r * r) / k;
      d[l.a].x -= (dx / r) * f;
      d[l.a].y -= (dy / r) * f;
      d[l.b].x += (dx / r) * f;
      d[l.b].y += (dy / r) * f;
    });
    pos.forEach((p, i) => {
      const r = Math.max(1e-6, Math.hypot(d[i].x, d[i].y));
      p.x += (d[i].x / r) * Math.min(r, t);
      p.y += (d[i].y / r) * Math.min(r, t);
      // A gentle pull to the middle keeps parts that aren't linked from drifting off.
      p.x *= 0.995;
      p.y *= 0.995;
    });
  }
  return pos;
}

export function networkFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const names = v.marks.map((m) => m.label.trim());
  if (names.length < 2) return null;
  const idx = new Map(names.map((n, i) => [norm(n), i] as const));
  const links = v.lines
    .filter((l) => ["edge", "arrow", "segment", "vector"].includes(l.kind) && l.through.length >= 2)
    .map((l) => ({ a: idx.get(norm(l.through[0])) ?? -1, b: idx.get(norm(l.through[1])) ?? -1, dir: l.kind === "arrow" || l.kind === "vector", l }))
    .filter((l) => l.a >= 0 && l.b >= 0);
  const style = norm(v.style || "graph");
  let raw = layoutNetwork(names, links, style, v.marks.map((m) => m.series.trim()));
  // A free layout lies along its longest direction, so it fills a wide frame instead of a diagonal.
  if (!["cycle", "tree", "layers", "hierarchy"].includes(style) && raw.length > 2) {
    const mx = raw.reduce((t, p) => t + p.x, 0) / raw.length;
    const my = raw.reduce((t, p) => t + p.y, 0) / raw.length;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    raw.forEach((p) => {
      sxx += (p.x - mx) ** 2;
      syy += (p.y - my) ** 2;
      sxy += (p.x - mx) * (p.y - my);
    });
    const th = -0.5 * Math.atan2(2 * sxy, sxx - syy);
    const c = Math.cos(th);
    const sn = Math.sin(th);
    raw = raw.map((p) => ({ x: (p.x - mx) * c - (p.y - my) * sn, y: (p.x - mx) * sn + (p.y - my) * c }));
  }
  const xs = raw.map((p) => p.x);
  const ys = raw.map((p) => p.y);
  const [a0, a1, b0, b1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Scale so nodes sit well apart, then fit in a frame of about 620 × 420.
  const gap = names.length <= 4 ? 175 : names.length <= 7 ? 140 : 110;
  const near = Math.min(
    ...raw.flatMap((p, i) => raw.slice(i + 1).map((q) => Math.hypot(p.x - q.x, p.y - q.y))),
  );
  let sc = gap / Math.max(near, 1e-3);
  sc = Math.min(sc, 560 / Math.max(a1 - a0, 1e-3), 380 / Math.max(b1 - b0, 1e-3));
  const pad = links.some((l) => l.a === l.b) ? 104 : 60;
  const W = Math.max(240, (a1 - a0) * sc + pad * 2);
  const H = Math.max(160, (b1 - b0) * sc + pad * 2);
  const pos = raw.map((p) => ({ x: pad + (p.x - a0) * sc + (W - pad * 2 - (a1 - a0) * sc) / 2, y: pad + (p.y - b0) * sc + (H - pad * 2 - (b1 - b0) * sc) / 2 }));
  // Short names (A, s1, Sunny) sit inside larger nodes, as in a textbook graph; longer ones go beside small nodes.
  const longest = Math.max(...names.map((n) => n.length));
  const inside = longest <= 6;
  const R = inside ? Math.min(27, Math.max(15, longest * 3.9 + 9)) : 9;
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  const both = new Set(links.map((l) => `${l.a}>${l.b}`));
  const cx = pos.reduce((t, p) => t + p.x, 0) / pos.length;
  const cy = pos.reduce((t, p) => t + p.y, 0) / pos.length;
  // k turns screen pixels into plate units, so node edges stay R pixels from the centre at any size.
  const geo = links.map((l, i) => {
    const p = pos[l.a];
    const q = pos[l.b];
    if (l.a === l.b) {
      // A loop on the outside of the node, away from the rest of the graph.
      const ang = Math.hypot(p.x - cx, p.y - cy) > 1 ? Math.atan2(p.y - cy, p.x - cx) : -Math.PI / 2;
      const path = (k: number) => {
        const r = R * k;
        const at = (t: number, d: number) => ({ x: p.x + Math.cos(ang + t) * d, y: p.y + Math.sin(ang + t) * d });
        const s0 = at(-0.6, r + 1 * k);
        const e0 = at(0.6, r + 5 * k);
        const c0 = at(-0.95, r + 62 * k);
        const c1 = at(0.95, r + 62 * k);
        return { d: `M${s0.x} ${s0.y}C${c0.x} ${c0.y} ${c1.x} ${c1.y} ${e0.x} ${e0.y}`, mid: at(0, r + 36 * k), s: s0, c: c0, e: e0, c1 };
      };
      return { i, l, loop: true, path };
    }
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    // Two links in opposite directions bow apart so both show.
    const bow = l.dir && both.has(`${l.b}>${l.a}`) ? 20 : 0;
    const path = (k: number) => {
      const s0 = { x: p.x + ux * (R + 2) * k, y: p.y + uy * (R + 2) * k };
      const e0 = { x: q.x - ux * (R + (l.dir ? 4 : 2)) * k, y: q.y - uy * (R + (l.dir ? 4 : 2)) * k };
      const c = { x: (s0.x + e0.x) / 2 - uy * bow, y: (s0.y + e0.y) / 2 + ux * bow };
      const m = { x: 0.25 * s0.x + 0.5 * c.x + 0.25 * e0.x, y: 0.25 * s0.y + 0.5 * c.y + 0.25 * e0.y };
      // A bowed pair's numbers sit just outside their own curve, so the two never touch.
      const off = bow ? 11 * k : 0;
      return { d: `M${s0.x} ${s0.y}Q${c.x} ${c.y} ${e0.x} ${e0.y}`, mid: { x: m.x - uy * off, y: m.y + ux * off }, s: s0, c, e: e0, c1: null };
    };
    return { i, l, loop: false, path };
  });
  const edges = geo.map((g) => ({ ...g, mid: g.path(1).mid }));
  geo.forEach((g) => {
    const { s: s0, c, e: e0, c1 } = g.path(1);
    for (let k = 0; k <= 20; k++) {
      const t = k / 20;
      const u = 1 - t;
      if (c1) ink.push([u * u * u * s0.x + 3 * u * u * t * c.x + 3 * u * t * t * c1.x + t * t * t * e0.x, u * u * u * s0.y + 3 * u * u * t * c.y + 3 * u * t * t * c1.y + t * t * t * e0.y]);
      else ink.push([u * u * s0.x + 2 * u * t * c.x + t * t * e0.x, u * u * s0.y + 2 * u * t * c.y + t * t * e0.y]);
    }
  });
  pos.forEach((p) => {
    for (let k = 0; k < 16; k++) ink.push([p.x + Math.cos((k / 16) * 2 * Math.PI) * R, p.y + Math.sin((k / 16) * 2 * Math.PI) * R]);
  });
  v.marks.forEach((m, i) => entries.push(entry(`n${i}`, m.label, m.detail, pos[i].x, pos[i].y, ideas, true, undefined, inside)));
  // Links with their own meaning (a weight with a reason, a transition) can be tapped too.
  edges.forEach((e) => e.l.l.detail.trim() && e.l.l.label.trim() && entries.push(entry(`e${e.i}`, e.l.l.label.trim(), e.l.l.detail, e.mid.x, e.mid.y, ideas, true)));
  const id = `net-${names.length}-${links.length}-${title.length}`;
  const layers = style === "layers" ? [...new Set(v.marks.map((m) => m.series.trim()))].filter(Boolean) : [];
  const art = (mm: ArtMap) => (
    <g>
      <defs>
        <marker id={`${id}-a`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">
          <path d="M0 1L9 5L0 9Z" className="visual-ink-fill" />
        </marker>
      </defs>
      <g transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`}>
        {edges.map((e) => (
          <path key={e.i} d={e.path(1 / mm.s).d} fill="none" className="visual-ink" strokeWidth={1.6 / mm.s} markerEnd={e.l.dir || e.loop ? `url(#${id}-a)` : undefined} opacity="0.8" />
        ))}
      </g>
      {edges.map((e) =>
        e.l.l.label.trim() && !e.l.l.detail.trim() ? (
          <text key={`w${e.i}`} x={mm.x(e.path(1 / mm.s).mid.x)} y={mm.y(e.path(1 / mm.s).mid.y)} textAnchor="middle" dominantBaseline="central" fontSize="12.5" fontWeight="600" className="visual-tick visual-weight" style={{ fontVariantNumeric: "tabular-nums" }}>
            {clip(e.l.l.label.trim(), 10)}
          </text>
        ) : null,
      )}
      {pos.map((p, i) => (
        <circle key={i} cx={mm.x(p.x)} cy={mm.y(p.y)} r={R} className={inside ? "visual-node visual-node-in" : "visual-node"} strokeWidth={inside ? 1.5 : 2} />
      ))}
      {layers.map((g, k) => {
        const col = pos.filter((_, i) => v.marks[i].series.trim() === g);
        if (!col.length) return null;
        const x = col.reduce((s, p) => s + p.x, 0) / col.length;
        return (
          <text key={g} x={mm.x(x)} y={mm.y(Math.min(...col.map((p) => p.y))) - 26} textAnchor="middle" fontSize="11.5" className="visual-tick" fontWeight="600">
            {clip(g, 18)}
            {k === 0 ? "" : ""}
          </text>
        );
      })}
    </g>
  );
  return { plate: { ...plateOf("network", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- circuit

const PART_NAME: Record<string, string> = {
  resistor: "Resistor",
  battery: "Battery",
  cell: "Cell",
  bulb: "Bulb",
  switch: "Switch",
  capacitor: "Capacitor",
  inductor: "Inductor",
  diode: "Diode",
  led: "LED",
  ammeter: "Ammeter",
  voltmeter: "Voltmeter",
  ac_source: "AC supply",
  ground: "Ground",
};
const PART_ABOUT: Record<string, string> = {
  resistor: "Limits the current; the voltage across it is V = IR.",
  battery: "Pushes charge round the circuit; the longer plate is the positive terminal.",
  cell: "A single cell; the longer plate is the positive terminal.",
  bulb: "Turns electrical energy into light and heat.",
  switch: "Opens or closes the circuit.",
  capacitor: "Stores charge on two plates separated by an insulator.",
  inductor: "A coil that resists changes in current by storing energy in its magnetic field.",
  diode: "Lets current through in one direction only, the way the arrow points.",
  led: "A diode that gives out light when current flows the way the arrow points.",
  ammeter: "Measures current; it goes in series.",
  voltmeter: "Measures voltage; it goes in parallel across a part.",
  ac_source: "A supply whose voltage swaps direction many times a second.",
  ground: "The 0 V reference point.",
};

/** A circuit symbol drawn along +x from −22 to 22, centred on 0 (CircuiTikZ proportions). */
function symbol(kind: string, s: number): ReactNode {
  const w = 1.8 / s;
  switch (kind) {
    case "resistor":
      return <path d="M-22 0H-16L-13 -7L-7 7L-1 -7L5 7L11 -7L14 0H22" fill="none" className="visual-ink" strokeWidth={w} strokeLinejoin="round" />;
    case "battery":
    case "cell": {
      const cells = kind === "battery" ? [-6, 6] : [0];
      return (
        <g className="visual-ink" strokeWidth={w}>
          <path d={`M-22 0H${cells[0] - 3}M${cells[cells.length - 1] + 3} 0H22`} fill="none" />
          {cells.map((c) => (
            <g key={c}>
              <path d={`M${c - 3} -6V6`} strokeWidth={w * 2} />
              <path d={`M${c + 3} -13V13`} />
            </g>
          ))}
          <text x="10" y="-15" fontSize="9" textAnchor="middle" className="visual-ink-fill" stroke="none">
            +
          </text>
        </g>
      );
    }
    case "bulb":
      return (
        <g className="visual-ink" strokeWidth={w} fill="none">
          <path d="M-22 0H-11M11 0H22" />
          <circle r="11" className="visual-ink visual-bg" />
          <path d="M-7.8 -7.8L7.8 7.8M-7.8 7.8L7.8 -7.8" />
        </g>
      );
    case "switch":
      return (
        <g className="visual-ink" strokeWidth={w} fill="none">
          <path d="M-22 0H-12M12 0H22M-12 0L10 -12" />
          <circle cx="-12" r="2" className="visual-ink-fill" />
          <circle cx="12" r="2" className="visual-ink-fill" />
        </g>
      );
    case "capacitor":
      return <path d="M-22 0H-4M4 0H22M-4 -12V12M4 -12V12" fill="none" className="visual-ink" strokeWidth={w} />;
    case "inductor":
      return <path d="M-22 0H-16A4 4 0 0 1 -8 0A4 4 0 0 1 0 0A4 4 0 0 1 8 0A4 4 0 0 1 16 0H22" fill="none" className="visual-ink" strokeWidth={w} />;
    case "diode":
    case "led":
      return (
        <g className="visual-ink" strokeWidth={w}>
          <path d="M-22 0H22M7 -10V10" fill="none" />
          <path d="M-7 -10L7 0L-7 10Z" className="visual-ink visual-bg" strokeLinejoin="round" />
          {kind === "led" && <path d="M0 -13L6 -20M5 -11L11 -18M6 -20l-3 0.4M6 -20l-0.4 3M11 -18l-3 0.4M11 -18l-0.4 3" fill="none" strokeWidth={w * 0.8} />}
        </g>
      );
    case "ammeter":
    case "voltmeter":
    case "ac_source":
      return (
        <g className="visual-ink" strokeWidth={w} fill="none">
          <path d="M-22 0H-11M11 0H22" />
          <circle r="11" className="visual-ink visual-bg" />
          {kind === "ac_source" ? (
            <path d="M-6 0C-4 -7 -1 -7 0 0S4 7 6 0" />
          ) : (
            <text y="0.5" fontSize="12" fontWeight="700" textAnchor="middle" dominantBaseline="central" className="visual-ink-fill" stroke="none">
              {kind === "ammeter" ? "A" : "V"}
            </text>
          )}
        </g>
      );
    default:
      return <path d="M-22 0H22" className="visual-ink" strokeWidth={w} />;
  }
}

export function circuitFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const P = new Map(v.marks.map((m) => [norm(m.label), m] as const));
  const parts = v.lines.filter((l) => l.through.length >= 1 && l.through.every((t) => P.has(norm(t))));
  if (!parts.some((l) => l.kind !== "wire")) return null;
  const xs = v.marks.map((m) => m.x);
  const ys = v.marks.map((m) => m.y);
  const [a0, a1, b0, b1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(110, 560 / Math.max(a1 - a0, 1e-3), 380 / Math.max(b1 - b0, 1e-3));
  // Symbols drawn half as large again as CircuiTikZ's, so they read at a glance; room at the sides for names.
  const Z = 1.45;
  const longName = Math.max(6, ...parts.map((l) => (l.label.trim() || PART_NAME[l.kind] || l.kind).length));
  const pad = 56;
  const padX = Math.max(pad, longName * 7.2 + 44);
  const W = (a1 - a0) * k + padX * 2;
  const H = (b1 - b0) * k + pad * 2;
  const at = (name: string) => {
    const m = P.get(norm(name))!;
    return { x: padX + (m.x - a0) * k, y: pad + (b1 - m.y) * k };
  };
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  const ends = new Map<string, number>();
  const counts: Record<string, number> = {};
  const drawn = parts.map((l, i) => {
    if (l.kind === "ground") {
      const p = at(l.through[0]);
      ends.set(norm(l.through[0]), (ends.get(norm(l.through[0])) ?? 0) + 1);
      entries.push(entry(`g${i}`, l.label.trim() || "Ground", l.detail || PART_ABOUT.ground, p.x, p.y + 24, ideas, true));
      return { i, kind: "ground", p, q: p, len: 0, ang: 0 };
    }
    const p = at(l.through[0]);
    const q = at(l.through[1] ?? l.through[0]);
    l.through.slice(0, 2).forEach((t) => ends.set(norm(t), (ends.get(norm(t)) ?? 0) + 1));
    const len = Math.hypot(q.x - p.x, q.y - p.y);
    const ang = Math.atan2(q.y - p.y, q.x - p.x);
    for (let t = 0; t <= 1.0001; t += 6 / Math.max(len, 6)) ink.push([p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t]);
    if (l.kind !== "wire") {
      const mx = (p.x + q.x) / 2;
      const my = (p.y + q.y) / 2;
      for (let a = 0; a < 16; a++) ink.push([mx + Math.cos((a / 16) * 2 * Math.PI) * 16 * Z, my + Math.sin((a / 16) * 2 * Math.PI) * 16 * Z]);
      counts[l.kind] = (counts[l.kind] ?? 0) + 1;
      const name = l.label.trim() || PART_NAME[l.kind] || l.kind;
      // The name sits beside the symbol, on its outer side.
      const nx = -Math.sin(ang);
      const ny = Math.cos(ang);
      const cx = W / 2;
      const cy = H / 2;
      const sg = (mx - cx) * nx + (my - cy) * ny >= 0 ? 1 : -1;
      entries.push(entry(`p${i}`, name, l.detail || PART_ABOUT[l.kind] || "", mx + nx * sg * 15 * Z, my + ny * sg * 15 * Z, ideas, true));
    }
    return { i, kind: l.kind, p, q, len, ang };
  });
  // A dot where three or more wires meet, as on any schematic.
  const dots = [...ends.entries()].filter(([, n]) => n >= 3).map(([name]) => at(name));
  v.marks.forEach((m, i) => m.detail.trim() && entries.push(entry(`n${i}`, m.label, m.detail, at(m.label).x, at(m.label).y, ideas)));
  const art = (mm: ArtMap) => (
    <g transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`}>
      {drawn.map((d) => {
        if (d.kind === "ground")
          return (
            <path key={d.i} d={`M${d.p.x} ${d.p.y}V${d.p.y + 12}M${d.p.x - 12} ${d.p.y + 12}H${d.p.x + 12}M${d.p.x - 8} ${d.p.y + 17}H${d.p.x + 8}M${d.p.x - 4} ${d.p.y + 22}H${d.p.x + 4}`} className="visual-ink" strokeWidth={1.8 / mm.s} fill="none" />
          );
        if (d.kind === "wire" || d.len < 50 * Z) return <path key={d.i} d={`M${d.p.x} ${d.p.y}L${d.q.x} ${d.q.y}`} className="visual-ink" strokeWidth={1.8 / mm.s} strokeLinecap="round" />;
        const mx = (d.p.x + d.q.x) / 2;
        const my = (d.p.y + d.q.y) / 2;
        const ux = Math.cos(d.ang);
        const uy = Math.sin(d.ang);
        return (
          <g key={d.i}>
            <path d={`M${d.p.x} ${d.p.y}L${mx - ux * 22 * Z} ${my - uy * 22 * Z}M${mx + ux * 22 * Z} ${my + uy * 22 * Z}L${d.q.x} ${d.q.y}`} className="visual-ink" strokeWidth={1.8 / mm.s} strokeLinecap="round" />
            <g transform={`translate(${mx} ${my}) rotate(${(d.ang * 180) / Math.PI}) scale(${Z})`}>{symbol(d.kind, mm.s * Z)}</g>
          </g>
        );
      })}
      {dots.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3.5 / mm.s} className="visual-ink-fill" />
      ))}
    </g>
  );
  return { plate: { ...plateOf("circuit", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- atom

export function atomFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const key = v.formula.trim().replace(/[^a-z]/gi, "");
  let z = ELEMENTS.findIndex((e) => e.toLowerCase() === key.toLowerCase()) + 1;
  if (!z) z = NAMES.findIndex((n) => n === key.toLowerCase() || (n === "aluminium" && key.toLowerCase() === "aluminum") || (n === "sulfur" && key.toLowerCase() === "sulphur")) + 1;
  if (!z) return null;
  const sym = ELEMENTS[z - 1];
  const name = NAMES[z - 1];
  const neutrons = MASS[z - 1] - z;
  const sh = shells(z);
  const R0 = 46;
  const step = sh.length > 4 ? 30 : 38;
  const Rmax = R0 + step * sh.length;
  const W = Rmax * 2 + 60;
  const H = Rmax * 2 + 40;
  const cx = W / 2;
  const cy = H / 2;
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  const named = (re: RegExp) => v.marks.find((m) => re.test(m.label));
  const nuc = named(/nucle/i);
  entries.push(entry("nucleus", nuc?.label || "Nucleus", nuc?.detail || `${z} protons and ${neutrons} neutrons: almost all the atom's mass, and its positive charge.`, cx + Math.cos(-0.8) * R0 * 0.78, cy + Math.sin(-0.8) * R0 * 0.78, ideas));
  const electrons: P[] = [];
  sh.forEach((n, s) => {
    const r = R0 + step * (s + 1);
    for (let a = 0; a < 72; a++) ink.push([cx + Math.cos((a / 72) * 2 * Math.PI) * r, cy + Math.sin((a / 72) * 2 * Math.PI) * r]);
    // Electrons evenly round the shell from the top, as in a textbook Bohr model.
    const at = (e: number) => -Math.PI / 2 + (e / n) * 2 * Math.PI;
    for (let e = 0; e < n; e++) electrons.push({ x: cx + Math.cos(at(e)) * r, y: cy + Math.sin(at(e)) * r });
    const outer = s === sh.length - 1;
    const m = outer ? named(/valence|outer/i) : named(new RegExp(`shell ${s + 1}|${["first", "second", "third", "fourth", "fifth"][s]} shell`, "i"));
    // The shell's name sits on its ring between two electrons, near the lower right.
    let k = 0;
    while (k + 1 < n && at(k + 1) <= Math.PI * 0.25) k++;
    const ang = n > 0 ? at(k) + Math.PI / n : Math.PI * 0.25;
    entries.push(
      entry(
        `s${s}`,
        m?.label || (outer && s > 0 ? `${n} valence electron${n === 1 ? "" : "s"}` : `Shell ${s + 1}: ${n}`),
        m?.detail || (outer ? `The outer shell holds ${n} electron${n === 1 ? "" : "s"}; these decide how ${name} bonds and reacts.` : `Shell ${s + 1} holds ${n} electron${n === 1 ? "" : "s"}.`),
        cx + Math.cos(ang) * r,
        cy + Math.sin(ang) * r,
        ideas,
        true,
      ),
    );
  });
  const art = (mm: ArtMap) => (
    <g>
      {sh.map((_, s) => (
        <circle key={s} cx={mm.x(cx)} cy={mm.y(cy)} r={(R0 + step * (s + 1)) * mm.s} fill="none" className="visual-axis" strokeWidth="1.25" />
      ))}
      <circle cx={mm.x(cx)} cy={mm.y(cy)} r={R0 * 0.78 * mm.s} className="visual-nucleus" />
      <text x={mm.x(cx)} y={mm.y(cy) - 7} textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="700" className="visual-ink-fill">
        {sym}
      </text>
      <text x={mm.x(cx)} y={mm.y(cy) + 14} textAnchor="middle" dominantBaseline="central" fontSize="11" fontWeight="600" className="visual-ink-fill">
        {z}p⁺ {neutrons}n
      </text>
      {electrons.map((e, i) => (
        <circle key={i} cx={mm.x(e.x)} cy={mm.y(e.y)} r={5.5} className="visual-electron" strokeWidth="1.5" />
      ))}
    </g>
  );
  return { plate: { ...plateOf("atom", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- punnett
export function punnettFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const p = punnett(v.formula.trim());
  if (!p) return null;
  const C = p.top.length > 2 ? 64 : 84;
  const head = 44;
  // Room on the left for the second parent's name, beside its column of gametes.
  const gx = 118;
  const gy = 36;
  const W = gx + head + C * p.top.length + 220;
  const H = gy + head + C * p.side.length + 20;
  const entries: PlateEntry[] = [];
  const ink: [number, number][] = [];
  const [l, r] = v.formula.split(/\s*(?:x|×|\*)\s*/i);
  entries.push(entry("top", `Parent 1 (${l.trim()})`, `Each gamete carries one allele of each gene: ${p.distinct[0].join(", ")}.`, gx + head + (C * p.top.length) / 2, gy - 8, ideas, true));
  entries.push(entry("side", `Parent 2 (${r.trim()})`, `Each gamete carries one allele of each gene: ${p.distinct[1].join(", ")}.`, gx + 8, gy + head + (C * p.side.length) / 2, ideas, true));
  for (let x = gx; x <= gx + head + C * p.top.length; x += 8) for (let y = gy; y <= gy + head + C * p.side.length; y += 8) ink.push([x, y]);
  // Trait names from the notes: marks in order, dominant then recessive for each gene.
  const trait = (i: number, dom: boolean) => v.marks[i * 2 + (dom ? 0 : 1)]?.label;
  const gcd = (x: number, y: number): number => (y ? gcd(y, x % y) : x);
  const lx = gx + head + C * p.top.length + 28;
  let ly = gy + head + 8;
  // Each phenotype gets a colour: its squares are tinted with it and its name carries a matching swatch.
  const order = [...p.pheno.entries()].sort((x, y) => y[1] - x[1]);
  const phOf = (c: string) => Array.from({ length: p.n }, (_, i) => (c[2 * i] === c[2 * i].toUpperCase() ? "D" : "r")).join("");
  const shade = new Map(order.map(([ph], i) => [ph, i] as const));
  const swatches: { y: number; i: number }[] = [];
  order.forEach(([ph, n], i) => {
      const words = ph
        .split("")
        .map((d, g) => trait(g, d === "D") || (d === "D" ? `Dominant ${String.fromCharCode(65 + g)}` : `recessive ${String.fromCharCode(97 + g)}`))
        .join(", ");
      const g = gcd(n, p.total);
      entries.push(entry(`ph${i}`, `${words}: ${n}/${p.total}`, `${Math.round((n / p.total) * 100)}% of offspring (${n / g} in ${p.total / g}) show this phenotype.`, lx + 6, ly, ideas, true, tone(i)));
      swatches.push({ y: ly, i });
      ly += 26;
    });
  ly += 8;
  const kinds = [...p.count.entries()];
  if (kinds.length <= 4)
    kinds.forEach(([gt, n], i) => {
      const hom = gt.length === 2 && gt[0] === gt[1];
      const what = gt.length === 2 ? (hom ? (gt[0] === gt[0].toUpperCase() ? "Homozygous dominant" : "Homozygous recessive") : "Heterozygous") : "Genotype";
      entries.push(entry(`g${i}`, `${gt}: ${n}/${p.total}`, `${what}: ${n} of ${p.total} squares.`, lx, ly, ideas, true));
      ly += 24;
    });
  const art = (mm: ArtMap) => (
    <g>
      {p.top.map((t, i) => (
        <text key={`t${i}`} x={mm.x(gx + head + C * (i + 0.5))} y={mm.y(gy + head / 2)} textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="650" className="visual-ink-fill" fontStyle="italic">
          {t}
        </text>
      ))}
      {p.side.map((t, i) => (
        <text key={`s${i}`} x={mm.x(gx + head / 2)} y={mm.y(gy + head + C * (i + 0.5))} textAnchor="middle" dominantBaseline="central" fontSize="16" fontWeight="650" className="visual-ink-fill" fontStyle="italic">
          {t}
        </text>
      ))}
      {p.cells.map((row, i) =>
        row.map((c, j) => {
          const k = shade.get(phOf(c)) ?? 0;
          return (
            <g key={`${i}-${j}`}>
              <rect x={mm.x(gx + head + C * j)} y={mm.y(gy + head + C * i)} width={C * mm.s} height={C * mm.s} className="visual-cell" strokeWidth="1.25" />
              <rect x={mm.x(gx + head + C * j) + 1} y={mm.y(gy + head + C * i) + 1} width={C * mm.s - 2} height={C * mm.s - 2} className={FILL[k % 6]} fillOpacity={0.13} strokeWidth="0" />
              <text x={mm.x(gx + head + C * (j + 0.5))} y={mm.y(gy + head + C * (i + 0.5))} textAnchor="middle" dominantBaseline="central" fontSize={p.n > 1 ? 15 : 19} fontWeight="600" className="visual-ink-fill" fontStyle="italic">
                {c}
              </text>
            </g>
          );
        }),
      )}
      {swatches.map((w) => (
        <rect key={`sw${w.i}`} x={mm.x(lx) - 7} y={mm.y(w.y) - 6} width="12" height="12" rx="3" className={FILL[w.i % 6]} fillOpacity={0.3} strokeWidth="0" />
      ))}
    </g>
  );
  // On a phone the grid alone fills the width; the parents and the key are listed under it.
  for (const e of entries) e.part.side = true;
  const narrowBox: [number, number, number, number] = [gx - 6, gy - 6, head + C * p.top.length + 12, head + C * p.side.length + 12];
  return { plate: { ...plateOf("punnett", title, [0, 0, W, H], "", art), ink, narrowBox }, entries };
}
