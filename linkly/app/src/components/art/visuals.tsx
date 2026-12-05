"use client";
// Detailed pictures the app draws itself from what the AI writes, for subjects no illustration covers:
// - plot: graphs of real functions (calculus, algebra, physics), with shaded areas, asymptotes and marked points.
// - geometry: points, lines, polygons, circles and angles to scale (theorems, trigonometry, proofs).
// - map: a world map from Natural Earth data (history, geography, economics), with places, shaded countries,
//   drawn territories and routes.
// Each becomes a PlateFit, so PlateView names its parts and handles tapping, Play and Test me like any plate.
// References: function-plot (sampling and breaking at asymptotes), JSXGraph (construction by named points),
// d3-geo's Natural Earth projection (projection formula below).
import { useEffect, useState, type ReactNode } from "react";
import { compile, compile2, pretty } from "@/lib/visual/expr";
import type { Visual } from "@/lib/types";
import { fitPlate, type ArtMap, type Plate, type PlateEntry, type PlateFit } from "./plates";
import { entry, fmt, INK, norm, plateOf, ticks, type Idea } from "./vkit";
import { atomFit, chartFit, circuitFit, networkFit, punnettFit } from "./science";
import { moleculeFit } from "./molecule";

// ---------------------------------------------------------------- plot

function plotFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const fns = v.fns.map((f) => ({ ...f, f: compile(f.expr) })).filter((f): f is typeof f & { f: (x: number) => number } => !!f.f);
  // A slope field for dy/dx = f(x, y) (differential equations), drawn under any solution curves.
  const slope = v.formula.trim() ? compile2(v.formula.replace(/^\s*(dy\/dx|y'|y′)\s*=\s*/i, "")) : null;
  if (!fns.length && v.marks.length < 2 && !slope) return null;
  const mx = v.marks.map((m) => m.x);
  const my = v.marks.map((m) => m.y);
  let [x0, x1] = v.x.length === 2 && v.x[1] > v.x[0] ? v.x : mx.length >= 2 ? [Math.min(...mx), Math.max(...mx)] : [-5, 5];
  if (!(x1 > x0)) [x0, x1] = [x0 - 1, x0 + 1];
  if (!(v.x.length === 2)) {
    const pad = (x1 - x0) * 0.12;
    x0 -= pad;
    x1 += pad;
  }
  const N = 480;
  const xs = Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N);
  const samples = fns.map((f) => xs.map((x) => f.f(x)));
  let [y0, y1] = v.y.length === 2 && v.y[1] > v.y[0] ? v.y : [NaN, NaN];
  if (!(y1 > y0)) {
    // Robust range: ignore the spikes near an asymptote.
    const all = samples.flat().filter(Number.isFinite).concat(my).sort((a, b) => a - b);
    if (!all.length && slope) all.push(x0 * 0.7, x1 * 0.7);
    if (!all.length) return null;
    const lo = all[Math.floor(all.length * 0.03)];
    const hi = all[Math.ceil(all.length * 0.97) - 1];
    const pad = Math.max((hi - lo) * 0.12, 0.5);
    [y0, y1] = [Math.min(lo - pad, my.length ? Math.min(...my) - pad : Infinity), Math.max(hi + pad, my.length ? Math.max(...my) + pad : -Infinity)];
    // Keep the x axis in view when it is nearly there.
    if (y0 > 0 && y0 < (y1 - y0) * 0.35) y0 = -(y1 - y0) * 0.04;
    if (y1 < 0 && -y1 < (y1 - y0) * 0.35) y1 = (y1 - y0) * 0.04;
  }
  const W = 640;
  const H = 420;
  const xTitle = (v.axes[0] ?? "").trim();
  const yTitle = (v.axes[1] ?? "").trim();
  const L = yTitle ? 62 : 44;
  const R = 18;
  const T = 14;
  const B = xTitle ? 50 : 30;
  const px = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const py = (y: number) => T + ((y1 - y) / (y1 - y0)) * (H - T - B);
  const inY = (y: number) => y >= y0 && y <= y1;
  const fnByLabel = new Map(fns.map((f, i) => [norm(f.label || f.expr), i] as const));
  const findFn = (name: string) => fnByLabel.get(norm(name)) ?? fns.findIndex((f) => norm(f.expr) === norm(name));

  // Curves, broken where they leave the view or jump (an asymptote).
  const paths = samples.map((ys) => {
    let d = "";
    let pen = false;
    ys.forEach((y, i) => {
      const prev = ys[i - 1];
      const jump = i > 0 && Math.abs(y - prev) > (y1 - y0) * 0.9;
      if (!Number.isFinite(y) || jump) {
        pen = false;
        if (!Number.isFinite(y)) return;
      }
      const yy = Math.max(y0 - (y1 - y0), Math.min(y1 + (y1 - y0), y));
      d += `${pen ? "L" : "M"}${px(xs[i]).toFixed(1)} ${py(yy).toFixed(1)}`;
      pen = true;
    });
    return d;
  });

  const entries: PlateEntry[] = [];
  // A function is named where it is in view, toward its right end, away from the other curves and the marked points.
  fns.forEach((f, k) => {
    const ys = samples[k];
    let best = -1;
    let score = -Infinity;
    for (let i = Math.floor(N * 0.35); i <= Math.floor(N * 0.94); i += 4) {
      const y = ys[i];
      if (!Number.isFinite(y) || !inY(y) || py(y) < T + 14 || py(y) > H - B - 10) continue;
      // Not lying along the x axis, where it would sit on the numbers.
      if (y0 <= 0 && y1 >= 0 && Math.abs(py(y) - py(0)) < 26) continue;
      const gap = Math.min(...samples.map((o, j) => (j === k || !Number.isFinite(o[i]) ? Infinity : Math.abs(py(o[i]) - py(y)))));
      const near = Math.min(Infinity, ...v.marks.map((m) => Math.hypot(px(m.x) - px(xs[i]), py(m.y) - py(y))));
      const s = Math.min(gap, 60) + i / N * 20 - Math.max(0, 40 - near) * 3;
      if (s > score) [score, best] = [s, i];
    }
    if (best < 0) return;
    const name = f.label.trim() || `y = ${pretty(f.expr)}`;
    entries.push(entry(`f${k}`, name, f.detail || (f.label.trim() ? `y = ${pretty(f.expr)}` : ""), px(xs[best]), py(samples[k][best]), ideas, true, k % 4 || undefined));
  });

  const shapes: ReactNode[] = [];
  v.lines.forEach((l, k) => {
    if (l.kind === "area") {
      const fi = l.through.length ? findFn(l.through[0]) : 0;
      const gi = l.through.length > 1 ? findFn(l.through[1]) : -1;
      if (fi < 0 || !fns[fi]) return;
      const [a, b] = l.range.length === 2 ? [Math.max(x0, Math.min(l.range[0], l.range[1])), Math.min(x1, Math.max(l.range[0], l.range[1]))] : [x0, x1];
      if (!(b > a)) return;
      const n = 120;
      const top: string[] = [];
      const bot: string[] = [];
      let sx = 0;
      let sy = 0;
      let c = 0;
      for (let i = 0; i <= n; i++) {
        const x = a + ((b - a) * i) / n;
        const y = Math.max(y0, Math.min(y1, fns[fi].f(x)));
        const g = gi >= 0 ? Math.max(y0, Math.min(y1, fns[gi].f(x))) : Math.max(y0, Math.min(y1, 0));
        if (!Number.isFinite(y) || !Number.isFinite(g)) continue;
        top.push(`${px(x).toFixed(1)} ${py(y).toFixed(1)}`);
        bot.unshift(`${px(x).toFixed(1)} ${py(g).toFixed(1)}`);
        sx += px(x);
        sy += (py(y) + py(g)) / 2;
        c++;
      }
      if (!c) return;
      shapes.push(<path key={`a${k}`} d={`M${top.join("L")}L${bot.join("L")}Z`} className="visual-area" />);
      if (l.label.trim()) entries.push(entry(`a${k}`, l.label.trim(), l.detail, sx / c, sy / c, ideas, true));
    } else if (l.kind === "asymptote" && l.range.length) {
      const val = l.range[0];
      const vertical = !l.through.length || /^x$/i.test(l.through[0]);
      if (vertical ? val < x0 || val > x1 : val < y0 || val > y1) return;
      const d = vertical ? `M${px(val)} ${T}V${H - B}` : `M${L} ${py(val)}H${W - R}`;
      shapes.push(<path key={`s${k}`} d={d} className="visual-dash" strokeWidth="1.25" strokeDasharray="5 4" fill="none" />);
      const name = l.label.trim() || (vertical ? `x = ${fmt(val)}` : `y = ${fmt(val)}`);
      entries.push(entry(`s${k}`, name, l.detail || "An asymptote: the curve gets ever closer to this line but never reaches it.", vertical ? px(val) : W - R - 50, vertical ? T + 16 : py(val), ideas, true));
    } else if ((l.kind === "segment" || l.kind === "line") && l.through.length >= 2) {
      const pts = l.through.map((t) => v.marks.find((m) => norm(m.label) === norm(t))).filter((m) => !!m);
      if (pts.length < 2) return;
      shapes.push(<path key={`l${k}`} d={`M${pts.map((p) => `${px(p.x)} ${py(p.y)}`).join("L")}`} className="visual-dash" strokeWidth="1.25" strokeDasharray="5 4" fill="none" />);
    }
  });
  v.marks.forEach((m, k) => {
    if (m.x < x0 || m.x > x1 || m.y < y0 || m.y > y1) return;
    entries.push(entry(`m${k}`, m.label, m.detail || `(${fmt(m.x)}, ${fmt(m.y)})`, px(m.x), py(m.y), ideas));
  });

  const tx = ticks(x0, x1, 8);
  const ty = ticks(y0, y1, 6);
  const field: [number, number, number, number][] = [];
  if (slope) {
    const kx = (W - L - R) / (x1 - x0), ky = (H - T - B) / (y1 - y0);
    const nx = 22, ny = 15, half = 7;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const x = x0 + ((i + 0.5) / nx) * (x1 - x0), y = y0 + ((j + 0.5) / ny) * (y1 - y0);
        const m = slope(x, y);
        if (!Number.isFinite(m)) continue;
        const dx = kx, dy = -m * ky;
        const n = Math.hypot(dx, dy) || 1;
        field.push([px(x) - (dx / n) * half, py(y) - (dy / n) * half, px(x) + (dx / n) * half, py(y) + (dy / n) * half]);
      }
  }
  const ax = y0 <= 0 && y1 >= 0 ? py(0) : H - B;
  // A titled y axis (data, a distribution) stands at the left edge, as in a chart, not through x = 0.
  const ay = !yTitle && x0 <= 0 && x1 >= 0 ? px(0) : L;
  const art = (mm: ArtMap) => {
    const X = mm.x;
    const Y = mm.y;
    const clip = `clip-plot-${title.length}-${fns.length}`;
    return (
      <g>
        <defs>
          <clipPath id={clip}>
            <rect x={X(L)} y={Y(T)} width={X(W - R) - X(L)} height={Y(H - B) - Y(T)} />
          </clipPath>
        </defs>
        {tx.map((t) => (
          <line key={`gx${t}`} x1={X(px(t))} x2={X(px(t))} y1={Y(T)} y2={Y(H - B)} className="visual-grid" strokeWidth="1" />
        ))}
        {ty.map((t) => (
          <line key={`gy${t}`} x1={X(L)} x2={X(W - R)} y1={Y(py(t))} y2={Y(py(t))} className="visual-grid" strokeWidth="1" />
        ))}
        <line x1={X(L)} x2={X(W - R)} y1={Y(ax)} y2={Y(ax)} className="visual-axis" strokeWidth="1.25" />
        <line x1={X(ay)} x2={X(ay)} y1={Y(T)} y2={Y(H - B)} className="visual-axis" strokeWidth="1.25" />
        {tx.map((t) =>
          t === 0 && ay !== L ? null : (
            <text key={`tx${t}`} x={X(px(t))} y={Y(ax) + 15} textAnchor="middle" fontSize="11" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
              {fmt(t)}
            </text>
          ),
        )}
        {ty.map((t) =>
          t === 0 && ax !== H - B ? null : (
            <text key={`ty${t}`} x={X(ay) - 7} y={Y(py(t))} textAnchor="end" dominantBaseline="central" fontSize="11" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
              {fmt(t)}
            </text>
          ),
        )}
        {xTitle ? (
          <text x={(X(L) + X(W - R)) / 2} y={Y(H) - 8} textAnchor="middle" fontSize="12.5" fontWeight="600" className="visual-tick">
            {xTitle}
          </text>
        ) : (
          <text x={X(W - R)} y={Y(ax) - 7} textAnchor="end" fontSize="12" fontStyle="italic" className="visual-tick">
            x
          </text>
        )}
        {yTitle ? (
          <text transform={`translate(${X(0) + 16} ${(Y(T) + Y(H - B)) / 2}) rotate(-90)`} textAnchor="middle" dominantBaseline="central" fontSize="12.5" fontWeight="600" className="visual-tick">
            {yTitle}
          </text>
        ) : (
          <text x={X(ay) + 7} y={Y(T) + 10} fontSize="12" fontStyle="italic" className="visual-tick">
            y
          </text>
        )}
        <g clipPath={`url(#${clip})`}>
          {field.map(([a, b, c, d], i) => (
            <line key={`sf${i}`} x1={X(a)} y1={Y(b)} x2={X(c)} y2={Y(d)} className="visual-axis" strokeWidth="1.25" strokeLinecap="round" opacity="0.55" />
          ))}
          <g transform={`matrix(${mm.s} 0 0 ${mm.s} ${X(0)} ${Y(0)})`}>
            {shapes}
            {paths.map((d, k) => (
              <path key={k} d={d} fill="none" className={INK[k % INK.length]} strokeWidth={2.25 / mm.s} strokeLinejoin="round" strokeLinecap="round" />
            ))}
          </g>
        </g>
      </g>
    );
  };
  const ink: [number, number][] = [];
  samples.forEach((ys) => ys.forEach((y, i) => i % 3 === 0 && Number.isFinite(y) && inY(y) && ink.push([px(xs[i]), py(y)])));
  return { plate: { ...plateOf("plot", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- geometry

function geometryFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  if (v.marks.length < 2) return null;
  const P = new Map(v.marks.map((m) => [norm(m.label), m] as const));
  const get = (s: string) => P.get(norm(s));
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  // Bounds, with circles.
  let [a0, a1, b0, b1] = [Infinity, -Infinity, Infinity, -Infinity];
  const grow = (x: number, y: number, r = 0) => {
    a0 = Math.min(a0, x - r);
    a1 = Math.max(a1, x + r);
    b0 = Math.min(b0, y - r);
    b1 = Math.max(b1, y + r);
  };
  v.marks.forEach((m) => grow(m.x, m.y));
  const circles = v.lines
    .filter((l) => l.kind === "circle" && l.through.length)
    .map((l) => {
      const c = get(l.through[0]);
      const r = l.range.length ? Math.abs(l.range[0]) : l.through.length > 1 && get(l.through[1]) ? dist(c!, get(l.through[1])!) : 0;
      return c && r > 0 ? { c, r, l } : null;
    })
    .filter((c) => !!c);
  circles.forEach((c) => grow(c.c.x, c.c.y, c.r));
  const span = Math.max(a1 - a0, b1 - b0, 1e-6);
  const pad = span * 0.14;
  a0 -= pad;
  a1 += pad;
  b0 -= pad;
  b1 += pad;
  const k = 560 / Math.max(a1 - a0, (b1 - b0) * 1.45);
  const W = (a1 - a0) * k;
  const H = (b1 - b0) * k;
  const px = (x: number) => (x - a0) * k;
  const py = (y: number) => (b1 - y) * k;
  const cx = (a0 + a1) / 2;
  const cy = (b0 + b1) / 2;
  const entries: PlateEntry[] = [];
  const shapes: ReactNode[] = [];
  const texts: { x: number; y: number; t: string }[] = [];
  const ink: [number, number][] = [];
  const trace = (ax: number, ay: number, bx: number, by: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 6));
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n;
      const y = ay + ((by - ay) * i) / n;
      if (x >= 0 && x <= W && y >= 0 && y <= H) ink.push([x, y]);
    }
  };
  // Where a whole line crosses the frame.
  const extend = (p: { x: number; y: number }, q: { x: number; y: number }, both: boolean) => {
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const far = span * 4;
    const n = Math.hypot(dx, dy) || 1;
    const e = { x: p.x + (dx / n) * far, y: p.y + (dy / n) * far };
    const s = both ? { x: p.x - (dx / n) * far, y: p.y - (dy / n) * far } : p;
    trace(px(s.x), py(s.y), px(e.x), py(e.y));
    return `M${px(s.x)} ${py(s.y)}L${px(e.x)} ${py(e.y)}`;
  };
  let tones = 0;
  let polys = 0;
  const pairs = (a: number[]) => Array.from({ length: Math.floor(a.length / 2) }, (_, j) => ({ x: a[2 * j], y: a[2 * j + 1] }));
  v.lines.forEach((l, i) => {
    // A body (a block, a lens) can be drawn straight from its corners, with no named points: points = [x, y, x, y, ...].
    const pts = l.kind === "polygon" && !l.through.length && l.points.length >= 6 ? pairs(l.points) : l.through.map(get).filter((p) => !!p);
    const named = l.label.trim();
    // A side with its own meaning (sin θ, the hypotenuse) gets a colour, and so does its name.
    const tone = l.kind === "vector" ? [2, 1, 3][tones++ % 3] : named && l.detail.trim() && l.kind === "segment" ? [1, 3, 2][tones++ % 3] : 0;
    const tell = (x: number, y: number) => {
      if (!named) return;
      if (l.detail.trim()) entries.push(entry(`l${i}`, named, l.detail, x, y, ideas, true, tone || undefined));
      else texts.push({ x, y, t: named });
    };
    if ((l.kind === "vector" || l.kind === "dashed") && pts.length >= 2) {
      // A force, velocity or field arrow (free-body diagrams), or a dashed construction line.
      const [p, q] = pts;
      const ax = px(p.x), ay = py(p.y), bx = px(q.x), by = py(q.y);
      trace(ax, ay, bx, by);
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const ux = (bx - ax) / len, uy = (by - ay) / len;
      if (l.kind === "vector") {
        const hl = 15, hw = 6.5;
        shapes.push(<path key={i} d={`M${ax} ${ay}L${bx - ux * hl * 0.8} ${by - uy * hl * 0.8}`} className={INK[tone]} strokeWidth="3" strokeLinecap="round" fill="none" />);
        shapes.push(
          <path key={`${i}h`} d={`M${bx} ${by}L${bx - ux * hl - uy * hw} ${by - uy * hl + ux * hw}L${bx - ux * hl + uy * hw} ${by - uy * hl - ux * hw}Z`} className={`${INK[tone]} visual-head-${tone}`} strokeWidth="1" strokeLinejoin="round" />,
        );
      } else shapes.push(<path key={i} d={`M${ax} ${ay}L${bx} ${by}`} className="visual-dash" strokeWidth="1.5" strokeDasharray="6 5" fill="none" />);
      const nx = -uy, ny = ux;
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      const sgn = (mx - px(cx)) * nx + (my - py(cy)) * ny >= 0 ? 1 : -1;
      // A vector's name goes by its head, where readers look for it.
      if (l.kind === "vector") tell(bx + ux * 18, by + uy * 18);
      else tell(mx + sgn * nx * 14, my + sgn * ny * 14);
    } else if ((l.kind === "segment" || l.kind === "line" || l.kind === "ray") && pts.length >= 2) {
      const [p, q] = pts;
      if (l.kind === "segment") trace(px(p.x), py(p.y), px(q.x), py(q.y));
      const whole = l.kind !== "segment";
      shapes.push(
        <path
          key={i}
          d={whole ? extend(p, q, l.kind === "line") : `M${px(p.x)} ${py(p.y)}L${px(q.x)} ${py(q.y)}`}
          className={tone ? INK[tone] : whole ? "visual-axis" : "visual-ink"}
          strokeWidth={tone ? 2.5 : whole ? 1.25 : 2}
          fill="none"
        />,
      );
      // A side's name sits off its middle, on the side away from the figure's centre.
      const mx = (p.x + q.x) / 2;
      const my = (p.y + q.y) / 2;
      const nx = -(q.y - p.y);
      const ny = q.x - p.x;
      const n = Math.hypot(nx, ny) || 1;
      const sgn = (mx - cx) * nx + (my - cy) * ny >= 0 ? 1 : -1;
      tell(px(mx) + (sgn * nx * 14) / n, py(my) - (sgn * ny * 14) / n);
    } else if (l.kind === "polygon" && pts.length >= 3) {
      pts.forEach((p, j) => {
        const q = pts[(j + 1) % pts.length];
        trace(px(p.x), py(p.y), px(q.x), py(q.y));
      });
      // Shapes go under the lines, in the order given: a block drawn after its slope sits on top of it.
      shapes.splice(polys, 0, <path key={i} d={`M${pts.map((p) => `${px(p.x)} ${py(p.y)}`).join("L")}Z`} className={polys ? "visual-shape visual-shape-2" : "visual-shape"} strokeWidth="2" strokeLinejoin="round" />);
      polys++;
      const gx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const gy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      tell(px(gx), py(gy));
    } else if (l.kind === "circle") {
      const c = circles.find((c) => c.l === l);
      if (!c) return;
      shapes.push(<circle key={i} cx={px(c.c.x)} cy={py(c.c.y)} r={c.r * k} className="visual-ink" strokeWidth="2" fill="none" />);
      for (let j = 0; j < 72; j++) ink.push([px(c.c.x) + Math.cos((j / 72) * 2 * Math.PI) * c.r * k, py(c.c.y) + Math.sin((j / 72) * 2 * Math.PI) * c.r * k]);
      tell(px(c.c.x + c.r * 0.72), py(c.c.y + c.r * 0.72));
    } else if ((l.kind === "angle" || l.kind === "right_angle") && pts.length === 3) {
      const [p, o, q] = pts;
      const a1 = Math.atan2(py(p.y) - py(o.y), px(p.x) - px(o.x));
      let a2 = Math.atan2(py(q.y) - py(o.y), px(q.x) - px(o.x));
      let sweep = a2 - a1;
      while (sweep <= -Math.PI) sweep += 2 * Math.PI;
      while (sweep > Math.PI) sweep -= 2 * Math.PI;
      a2 = a1 + sweep;
      const ox = px(o.x);
      const oy = py(o.y);
      if (l.kind === "right_angle") {
        const r = 13;
        const u = [Math.cos(a1) * r, Math.sin(a1) * r];
        const w = [Math.cos(a2) * r, Math.sin(a2) * r];
        shapes.push(<path key={i} d={`M${ox + u[0]} ${oy + u[1]}L${ox + u[0] + w[0]} ${oy + u[1] + w[1]}L${ox + w[0]} ${oy + w[1]}`} className="visual-ink" strokeWidth="1.5" fill="none" />);
      } else {
        const r = 26;
        shapes.push(
          <path key={i} d={`M${ox} ${oy}L${ox + Math.cos(a1) * r} ${oy + Math.sin(a1) * r}A${r} ${r} 0 0 ${sweep > 0 ? 1 : 0} ${ox + Math.cos(a2) * r} ${oy + Math.sin(a2) * r}Z`} className="visual-angle" strokeWidth="1.5" />,
        );
      }
      const mid = a1 + sweep / 2;
      tell(ox + Math.cos(mid) * 44, oy + Math.sin(mid) * 44);
    }
  });
  // Points that only mark where an arrow or dashed line ends, with nothing to say, aren't shown as points.
  const tips = new Set(v.lines.filter((l) => (l.kind === "vector" || l.kind === "dashed") && l.through.length >= 2).map((l) => norm(l.through[1])));
  const used = new Set(v.lines.filter((l) => l.kind !== "vector" && l.kind !== "dashed").flatMap((l) => l.through.map(norm)));
  // So is a point inside a drawn body where its forces start (a block's centre): the body itself is named.
  const bodies = v.lines.filter((l) => l.kind === "polygon").map((l) => (l.through.length ? l.through.map((t) => v.marks.find((m) => norm(m.label) === norm(t))).filter((m): m is (typeof v.marks)[number] => !!m) : pairs(l.points)));
  const inBody = (x: number, y: number) =>
    bodies.some((b) => {
      let c = false;
      for (let a = 0, z = b.length - 1; a < b.length; z = a++) if (b[a].y > y !== b[z].y > y && x < ((b[z].x - b[a].x) * (y - b[a].y)) / (b[z].y - b[a].y) + b[a].x) c = !c;
      return c;
    });
  const tails = new Set(v.lines.filter((l) => l.kind === "vector" && l.through.length >= 2).map((l) => norm(l.through[0])));
  v.marks.forEach((m, i) => {
    if (tips.has(norm(m.label)) && !used.has(norm(m.label)) && !m.detail.trim()) return;
    if (tails.has(norm(m.label)) && !used.has(norm(m.label)) && !m.detail.trim() && inBody(m.x, m.y)) return;
    entries.push(entry(`m${i}`, m.label, m.detail, px(m.x), py(m.y), ideas));
  });
  const art = (mm: ArtMap) => (
    <g>
      <g transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`} style={{ vectorEffect: "non-scaling-stroke" }}>
        {shapes}
      </g>
      {texts.map((t, i) => (
        <text key={i} x={mm.x(t.x)} y={mm.y(t.y)} textAnchor="middle" dominantBaseline="central" fontSize="14" fontStyle="italic" className="visual-ink-fill visual-name">
          {t.t}
        </text>
      ))}
    </g>
  );
  return { plate: { ...plateOf("geometry", title, [0, 0, W, H], "", art), ink }, entries };
}

// ---------------------------------------------------------------- map

export interface World {
  k: number;
  countries: { n: string; a: string[]; iso: string; cont: string; sub: string; d: string }[];
}
let worldCache: World | null = null;
let worldLoad: Promise<World | null> | null = null;
/** The world map, fetched once when a map is first shown (about 60 kB compressed). */
export function useWorld(want: boolean): World | null {
  const [w, setW] = useState<World | null>(worldCache);
  useEffect(() => {
    if (!want || worldCache) return;
    worldLoad ??= fetch("/atlas/world.json")
      .then((r) => (r.ok ? (r.json() as Promise<World>) : null))
      .catch(() => null);
    let live = true;
    worldLoad.then((d) => {
      worldCache = d;
      if (live) setW(d);
    });
    return () => {
      live = false;
    };
  }, [want]);
  return w;
}

/** Natural Earth I projection (Šavrič et al.), the same one the map data was drawn in; y grows downward. */
function project(lon: number, lat: number, K: number): [number, number] {
  const l = (lon * Math.PI) / 180;
  const p = (lat * Math.PI) / 180;
  const p2 = p * p;
  const p4 = p2 * p2;
  const x = l * (0.8707 - 0.131979 * p2 - 0.013791 * p4 + 0.003971 * p4 * p4 * p2 - 0.001529 * p4 * p4 * p4);
  const y = p * (1.007226 + 0.015085 * p2 - 0.044475 * p4 * p2 + 0.028874 * p4 * p4 - 0.005916 * p4 * p4 * p2);
  return [x * K, -y * K];
}

const REGIONS: [RegExp, [number, number, number, number]][] = [
  [/world|global|earth/, [-168, -56, 180, 78]],
  [/mediterr|roman|greece|greek/, [-10, 27, 42, 48]],
  [/europe/, [-12, 34, 45, 71]],
  [/middle east|near east|mesopotam|levant|arab/, [24, 10, 64, 42]],
  [/east asia|china|japan|korea/, [92, 15, 148, 54]],
  [/south ?east asia/, [90, -12, 142, 26]],
  [/south asia|india/, [60, 4, 98, 38]],
  [/asia/, [25, -10, 150, 62]],
  [/africa/, [-20, -36, 55, 38]],
  [/south america|latin/, [-85, -56, -32, 14]],
  [/north america/, [-168, 8, -50, 74]],
  [/united states|usa|\bus\b|america/, [-126, 23, -65, 50]],
  [/americas/, [-168, -56, -30, 74]],
  [/oceania|australia|pacific/, [108, -48, 180, 2]],
];
const ALIAS: Record<string, string[]> = {
  england: ["United Kingdom"],
  britain: ["United Kingdom"],
  "great britain": ["United Kingdom"],
  uk: ["United Kingdom"],
  usa: ["United States of America"],
  us: ["United States of America"],
  "united states": ["United States of America"],
  america: ["United States of America"],
  persia: ["Iran"],
  holland: ["Netherlands"],
  burma: ["Myanmar"],
  siam: ["Thailand"],
  ceylon: ["Sri Lanka"],
  "soviet union": ["Russia", "Ukraine", "Belarus", "Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan", "Georgia", "Armenia", "Azerbaijan", "Moldova", "Lithuania", "Latvia", "Estonia"],
  ussr: ["Russia", "Ukraine", "Belarus", "Kazakhstan", "Uzbekistan", "Turkmenistan", "Kyrgyzstan", "Tajikistan", "Georgia", "Armenia", "Azerbaijan", "Moldova", "Lithuania", "Latvia", "Estonia"],
  czechoslovakia: ["Czechia", "Slovakia"],
  yugoslavia: ["Serbia", "Croatia", "Slovenia", "Bosnia and Herz.", "Montenegro", "North Macedonia", "Kosovo"],
  "ottoman empire": ["Turkey"],
  prussia: ["Germany"],
  "west germany": ["Germany"],
  "east germany": ["Germany"],
  "czech republic": ["Czechia"],
  "ivory coast": ["Côte d'Ivoire"],
  zaire: ["Dem. Rep. Congo"],
  "congo": ["Dem. Rep. Congo"],
  "korea": ["South Korea", "North Korea"],
};

type Ring = { minX: number; minY: number; maxX: number; maxY: number; area: number };
const centres = new Map<string, [number, number]>();
/** Where to name a country: the middle of its biggest piece. */
function centreOf(d: string, key: string): [number, number] {
  const hit = centres.get(key);
  if (hit) return hit;
  let best: Ring | null = null;
  let cur: Ring | null = null;
  let x = 0;
  let y = 0;
  const close = () => {
    if (cur) {
      cur.area = (cur.maxX - cur.minX) * (cur.maxY - cur.minY);
      if (!best || cur.area > best.area) best = cur;
    }
  };
  for (const m of d.matchAll(/([Mlz])([^Mlz]*)/g)) {
    if (m[1] === "z") continue;
    const [a, b] = m[2].trim().split(/\s+/).map(Number);
    if (m[1] === "M") {
      close();
      x = a;
      y = b;
      cur = { minX: x, minY: y, maxX: x, maxY: y, area: 0 };
    } else {
      x += a;
      y += b;
    }
    if (cur) {
      cur.minX = Math.min(cur.minX, x);
      cur.maxX = Math.max(cur.maxX, x);
      cur.minY = Math.min(cur.minY, y);
      cur.maxY = Math.max(cur.maxY, y);
    }
  }
  close();
  const r = best as Ring | null;
  const c: [number, number] = r ? [(r.minX + r.maxX) / 2, (r.minY + r.maxY) / 2] : [0, 0];
  centres.set(key, c);
  return c;
}

function mapFit(v: Visual, title: string, ideas: Idea[], world: World): PlateFit | null {
  const K = world.k;
  const byName = new Map<string, number>();
  // Other names first, so a country's own name always wins ("China" is also an alternative name of Hong Kong).
  world.countries.forEach((c, i) => c.a.forEach((n) => byName.has(norm(n)) || byName.set(norm(n), i)));
  world.countries.forEach((c, i) => byName.set(norm(c.n), i));
  const find = (name: string): number[] => {
    const n = norm(name).replace(/^the /, "");
    const al = ALIAS[n];
    if (al) return al.map((a) => byName.get(norm(a))).filter((i): i is number => i !== undefined);
    const i = byName.get(n);
    return i === undefined ? [] : [i];
  };
  const places = v.marks.filter((m) => Math.abs(m.y) <= 85 && Math.abs(m.x) <= 180);
  const shaded = v.areas.map((a) => ({ a, idx: find(a.name) })).filter((a) => a.idx.length);
  const terr = v.lines
    .filter((l) => l.kind === "territory" && l.points.length >= 6)
    .map((l) => ({ l, pts: Array.from({ length: Math.floor(l.points.length / 2) }, (_, i) => [l.points[2 * i], l.points[2 * i + 1]] as [number, number]) }));
  if (!places.length && !shaded.length && !terr.length) return null;

  // The view: a named region, or whatever the content covers.
  const reg = REGIONS.find(([re]) => re.test(norm(v.region)));
  let bounds: [number, number, number, number];
  if (reg && v.region.trim()) bounds = reg[1];
  else {
    const lons: number[] = [];
    const lats: number[] = [];
    places.forEach((p) => (lons.push(p.x), lats.push(p.y)));
    terr.forEach((t) => t.pts.forEach(([a, b]) => (lons.push(a), lats.push(b))));
    let [w, s, e, n] = lons.length ? [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] : [-168, -56, 180, 78];
    // Shaded countries widen the view by their projected box later.
    const padX = Math.max((e - w) * 0.2, 6);
    const padY = Math.max((n - s) * 0.2, 5);
    [w, s, e, n] = [w - padX, s - padY, e + padX, n + padY];
    bounds = [Math.max(-180, w), Math.max(-60, s), Math.min(180, e), Math.min(84, n)];
  }
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 8; j++) {
      const [x, y] = project(bounds[0] + ((bounds[2] - bounds[0]) * i) / 8, bounds[1] + ((bounds[3] - bounds[1]) * j) / 8, K);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  if (!(reg && v.region.trim()))
    shaded.forEach((s) =>
      s.idx.forEach((i) => {
        const [x, y] = centreOf(world.countries[i].d, world.countries[i].n);
        const r = K * 0.06;
        minX = Math.min(minX, x - r);
        maxX = Math.max(maxX, x + r);
        minY = Math.min(minY, y - r);
        maxY = Math.max(maxY, y + r);
      }),
    );
  // Not too tall for a page: widen a tall view. Not a thin strip either: deepen a wide one.
  const wantW = (maxY - minY) * 1.25;
  if (maxX - minX < wantW) {
    const c = (minX + maxX) / 2;
    minX = c - wantW / 2;
    maxX = c + wantW / 2;
  }
  const wantH = (maxX - minX) / 2;
  if (maxY - minY < wantH) {
    const c = (minY + maxY) / 2;
    minY = c - wantH / 2;
    maxY = c + wantH / 2;
  }
  const box: Plate["box"] = [minX, minY, maxX - minX, maxY - minY];

  const on = new Set(shaded.flatMap((s) => s.idx));
  const entries: PlateEntry[] = [];
  shaded.forEach((s, k) => {
    // Name the biggest of a group (the Soviet Union at Russia).
    const big = s.idx.map((i) => ({ i, c: centreOf(world.countries[i].d, world.countries[i].n) }))[0];
    entries.push(entry(`c${k}`, s.a.name, s.a.detail, big.c[0], big.c[1], ideas, true));
  });
  terr.forEach((t, k) => {
    const xy = t.pts.map(([a, b]) => project(a, b, K));
    const c = [xy.reduce((s, p) => s + p[0], 0) / xy.length, xy.reduce((s, p) => s + p[1], 0) / xy.length];
    if (t.l.label.trim()) entries.push(entry(`t${k}`, t.l.label.trim(), t.l.detail, c[0], c[1], ideas, true));
  });
  const at = new Map(places.map((p) => [norm(p.label), project(p.x, p.y, K)] as const));
  const routes = v.lines
    .filter((l) => (l.kind === "route" || l.kind === "segment") && l.through.length >= 2)
    .map((l) => ({ l, pts: l.through.map((t) => at.get(norm(t))).filter((p) => !!p) }))
    .filter((r) => r.pts.length >= 2);
  routes.forEach((r, k) => {
    if (!r.l.label.trim()) return;
    const i = Math.floor((r.pts.length - 1) / 2);
    const [a, b] = [r.pts[i], r.pts[i + 1]];
    entries.push(entry(`r${k}`, r.l.label.trim(), r.l.detail, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.12, ideas, true));
  });
  places.forEach((p, k) => {
    const [x, y] = project(p.x, p.y, K);
    entries.push(entry(`p${k}`, p.label, [p.when.trim(), p.detail].filter(Boolean).join(": "), x, y, ideas));
  });

  // The routes' curves, so names keep off them (same bend as drawn below).
  const ink: [number, number][] = [];
  routes.forEach((r) =>
    r.pts.slice(1).forEach((b, i) => {
      const a = r.pts[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const q = [(a[0] + b[0]) / 2 + dy * 0.18, (a[1] + b[1]) / 2 - dx * 0.18 - Math.abs(dx) * 0.06];
      for (let t = 0; t <= 1; t += 0.05) ink.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * q[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * q[1] + t * t * b[1]]);
    }),
  );
  const id = `map-${Math.round(minX)}-${Math.round(minY)}`;
  const art = (mm: ArtMap) => {
    const sw = 1 / mm.s;
    const curve = (a: [number, number], b: [number, number]) => {
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      return `Q${mx + dy * 0.18} ${my - dx * 0.18 - Math.abs(dx) * 0.06} ${b[0]} ${b[1]}`;
    };
    return (
      <g>
        <defs>
          <clipPath id={id}>
            <rect x={mm.x0} y={mm.y0} width={mm.w} height={mm.h} rx="12" />
          </clipPath>
          <marker id={`${id}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 1L9 5L0 9Z" className="visual-route-head" />
          </marker>
        </defs>
        <g clipPath={`url(#${id})`}>
          <rect x={mm.x0} y={mm.y0} width={mm.w} height={mm.h} className="visual-sea" />
          <g transform={`matrix(${mm.s} 0 0 ${mm.s} ${mm.x(0)} ${mm.y(0)})`}>
            {world.countries.map((c, i) => (
              <path key={i} d={c.d} className="visual-land" strokeWidth={sw * 0.8} data-on={on.has(i) || undefined} />
            ))}
            {terr.map((t, k) => (
              <path
                key={k}
                d={`M${t.pts.map(([a, b]) => project(a, b, K).join(" ")).join("L")}Z`}
                className="visual-territory"
                strokeWidth={sw * 1.75}
                strokeDasharray={`${sw * 6} ${sw * 4}`}
                strokeLinejoin="round"
              />
            ))}
            {routes.map((r, k) => (
              <path
                key={k}
                d={`M${r.pts[0].join(" ")}${r.pts.slice(1).map((p, i) => curve(r.pts[i], p)).join("")}`}
                fill="none"
                className="visual-route"
                strokeWidth={sw * 2.25}
                strokeLinecap="round"
                markerEnd={`url(#${id}-arrow)`}
              />
            ))}
          </g>
        </g>
      </g>
    );
  };
  return { plate: { ...plateOf("map", title, box, "Map: Natural Earth", art), ink }, entries };
}

// ----------------------------------------------------------------

/** The detailed picture the AI asked for, if it can be drawn. A map needs the world data loaded. */
export function fitVisual(v: Visual | undefined, title: string, ideas: Idea[], world: World | null): PlateFit | null {
  if (!v || v.type === "none") return null;
  const t = title.trim() || "Picture";
  try {
    if (v.type === "plate") return v.plate.trim() ? fitPlate(t, ideas, v.plate.trim()) : null;
    if (v.type === "plot") return plotFit(v, t, ideas);
    if (v.type === "geometry") return geometryFit(v, t, ideas);
    if (v.type === "map") return world ? mapFit(v, t, ideas, world) : null;
    if (v.type === "chart") return chartFit(v, t, ideas);
    if (v.type === "network") return networkFit(v, t, ideas);
    if (v.type === "circuit") return circuitFit(v, t, ideas);
    if (v.type === "atom") return atomFit(v, t, ideas);
    if (v.type === "punnett") return punnettFit(v, t, ideas);
    if (v.type === "molecule") return moleculeFit(v, t, ideas);
  } catch {
    return null;
  }
  return null;
}
