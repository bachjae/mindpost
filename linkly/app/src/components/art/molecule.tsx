"use client";
// Skeletal formulas drawn from SMILES, the way chemistry textbooks draw them: carbons are corners,
// heteroatoms are lettered with their hydrogens, double bonds sit inside rings, aromatic rings are
// drawn in a Kekulé form. Functional groups are found and named when the lesson doesn't name parts.
// References: RDKit's and CDK's depiction rules (bond offsets, label placement, Kekulé assignment).
import type { ReactNode } from "react";
import { formulaOf, molecule, type Mol } from "@/lib/visual/smiles";
import type { Visual } from "@/lib/types";
import type { ArtMap, PlateEntry, PlateFit } from "./plates";
import { entry, plateOf, type Idea } from "./vkit";

const TONE: Record<string, number> = { O: 2, N: 1, S: 3, P: 2, F: 3, Cl: 3, Br: 2, I: 1 };
const SUB = (n: number) => String(n).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[+d]);

/** Turn aromatic bonds into alternating single and double bonds (a perfect matching on the atoms that need one). */
function kekulize(m: Mol): Map<number, number> | null {
  const orders = new Map<number, number>();
  m.bonds.forEach((b, i) => orders.set(i, b.order === 1.5 ? 1 : b.order));
  const arom = m.bonds.map((b, i) => (b.order === 1.5 ? i : -1)).filter((i) => i >= 0);
  if (!arom.length) return orders;
  const deg = (k: number) => m.bonds.filter((b) => b.a === k || b.b === k).length;
  const exoDouble = (k: number) => m.bonds.some((b) => (b.a === k || b.b === k) && b.order === 2);
  const needs = new Set<number>();
  m.atoms.forEach((a, k) => {
    if (!a.aromatic || exoDouble(k)) return;
    if (a.el === "C" || a.el === "B") needs.add(k);
    else if (a.el === "N" && a.h === 0 && a.charge === 0 && deg(k) === 2) needs.add(k);
  });
  const cand = arom.filter((i) => needs.has(m.bonds[i].a) && needs.has(m.bonds[i].b));
  const left = [...needs];
  const used = new Set<number>();
  let steps = 0;
  const solve = (): boolean => {
    if (++steps > 20000) return false;
    const k = left.find((x) => !used.has(x));
    if (k === undefined) return true;
    for (const i of cand) {
      const b = m.bonds[i];
      if (b.a !== k && b.b !== k) continue;
      const o = b.a === k ? b.b : b.a;
      if (used.has(o)) continue;
      used.add(k), used.add(o), orders.set(i, 2);
      if (solve()) return true;
      used.delete(k), used.delete(o), orders.set(i, 1);
    }
    return false;
  };
  return solve() ? orders : null;
}

/** Named groups, found from the bond graph, for when the lesson doesn't name parts itself. */
function groups(m: Mol): { label: string; detail: string; at: number }[] {
  const out: { label: string; detail: string; at: number }[] = [];
  const nb = (k: number) => m.bonds.filter((b) => b.a === k || b.b === k).map((b) => ({ o: b.a === k ? b.b : b.a, order: b.order }));
  const el = (k: number) => m.atoms[k].el;
  const seen = new Set<string>();
  const add = (label: string, detail: string, at: number) => {
    if (seen.has(label) || out.length >= 6) return;
    seen.add(label);
    out.push({ label, detail, at });
  };
  m.atoms.forEach((a, k) => {
    if (a.el !== "C") return;
    const n = nb(k);
    const dO = n.find((x) => x.order === 2 && el(x.o) === "O");
    if (dO) {
      const sO = n.find((x) => x.order !== 2 && el(x.o) === "O");
      const sN = n.find((x) => x.order !== 2 && el(x.o) === "N");
      const cs = n.filter((x) => el(x.o) === "C").length;
      if (sO && m.atoms[sO.o].h > 0) add("Carboxylic acid", "C(=O)OH: gives up H⁺, so the molecule is an acid.", k);
      else if (sO) add("Ester", "C(=O)O–C: made from an acid and an alcohol; esters often smell fruity.", k);
      else if (sN && a.aromatic) add("Amide C=O in the ring", "C(=O) next to ring nitrogen (a lactam): it can accept hydrogen bonds.", dO.o);
      else if (sN) add("Amide", "C(=O)N: the bond that links amino acids in proteins (a peptide bond).", k);
      else if (cs >= 2 || (cs === 1 && a.aromatic)) add("Ketone", "C=O between two carbons.", dO.o);
      else add("Aldehyde", "C=O at the end of a chain, with an H on the carbon.", dO.o);
    }
    if (!a.aromatic && n.some((x) => x.order === 2 && el(x.o) === "C")) add("Alkene", "C=C double bond: flat, and the site where addition reactions happen.", k);
    if (n.some((x) => x.order === 3 && el(x.o) === "C")) add("Alkyne", "C≡C triple bond: a straight line of four atoms.", k);
  });
  m.atoms.forEach((a, k) => {
    const n = nb(k);
    const carbonyl = (c: number) => nb(c).some((x) => x.order === 2 && el(x.o) === "O");
    if (a.el === "O" && n.length === 1 && a.h === 1 && el(n[0].o) === "C" && !carbonyl(n[0].o))
      add(m.atoms[n[0].o].aromatic ? "Phenol OH" : "Hydroxyl", m.atoms[n[0].o].aromatic ? "OH on a benzene ring: a weak acid." : "–OH: makes the molecule an alcohol and lets it hydrogen-bond.", k);
    if (a.el === "O" && !a.aromatic && n.length === 2 && n.every((x) => el(x.o) === "C" && x.order === 1) && !n.some((x) => carbonyl(x.o))) add("Ether", "C–O–C: an oxygen bridging two carbons.", k);
    if (a.el === "N" && !a.aromatic && !n.some((x) => carbonyl(x.o)) && n.every((x) => x.order === 1)) add("Amine", "N with a lone pair: a base that can pick up H⁺.", k);
    if (["F", "Cl", "Br", "I"].includes(a.el)) add(`${a.el === "F" ? "Fluoro" : a.el === "Cl" ? "Chloro" : a.el === "Br" ? "Bromo" : "Iodo"} group`, "A halogen on carbon: a leaving group in substitution reactions.", k);
  });
  m.rings.forEach((r) => {
    if (r.every((k) => m.atoms[k].aromatic) && r.some((k) => m.atoms[k].el !== "C")) add(r.some((k) => m.atoms[k].el === "N") ? "Aromatic ring with N" : "Aromatic heterocycle", "A flat ring with a non-carbon atom in it, like the bases in DNA and many drugs.", r.find((k) => m.atoms[k].el !== "C")!);
    if (r.length === 6 && r.every((k) => m.atoms[k].aromatic && m.atoms[k].el === "C")) add("Benzene ring", "Six carbons sharing six π electrons, so the ring is extra stable.", r[0]);
  });
  return out;
}

export function moleculeFit(v: Visual, title: string, ideas: Idea[]): PlateFit | null {
  const m = molecule(v.formula);
  if (!m) return null;
  const orders = kekulize(m);
  const n = m.atoms.length;
  // Lay the molecule along its long axis, snapped to 30° so rings keep a textbook orientation.
  const cx0 = m.xy.reduce((t, p) => t + p.x, 0) / n, cy0 = m.xy.reduce((t, p) => t + p.y, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  m.xy.forEach((p) => ((sxx += (p.x - cx0) ** 2), (syy += (p.y - cy0) ** 2), (sxy += (p.x - cx0) * (p.y - cy0))));
  const theta = n > 2 ? Math.round(-0.5 * Math.atan2(2 * sxy, sxx - syy) / (Math.PI / 6)) * (Math.PI / 6) : 0;
  const L = 50;
  const pts = m.xy.map((p) => {
    const x = p.x - cx0, y = p.y - cy0;
    return { x: (x * Math.cos(theta) - y * Math.sin(theta)) * L, y: (x * Math.sin(theta) + y * Math.cos(theta)) * L };
  });
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const pad = 40;
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - pad;
  const W = Math.max(Math.max(...xs) - minX + pad, 220);
  const H = Math.max(...ys) - minY + pad + 34;
  const P = pts.map((p) => ({ x: p.x - minX + (W - (Math.max(...xs) - minX + pad)) / 2, y: p.y - minY }));
  const nb = (k: number) => m.bonds.filter((b) => b.a === k || b.b === k).map((b) => (b.a === k ? b.b : b.a));
  // Which atoms carry a letter: everything but carbon, plus a lone carbon (methane) or a charged one.
  const lettered = m.atoms.map((a, k) => a.el !== "C" || nb(k).length === 0 || a.charge !== 0);
  const label = (k: number) => {
    const a = m.atoms[k];
    const hs = a.h ? `H${a.h > 1 ? SUB(a.h) : ""}` : "";
    const ch = a.charge ? `${Math.abs(a.charge) > 1 ? Math.abs(a.charge) : ""}${a.charge > 0 ? "+" : "−"}` : "";
    // Hydrogens go on the side away from the bonds (HO– on the left end, –OH on the right).
    const ns = nb(k);
    const left = ns.length > 0 && ns.every((o) => P[o].x > P[k].x + 1);
    return { text: left && hs ? `${hs}${a.el}` : `${a.el}${hs}`, charge: ch, anchor: left && hs ? "end" : "start", lead: left && hs ? a.el.length : a.el.length };
  };
  const ringCentre = (i: number) => {
    const r = m.rings.find((ring) => ring.includes(m.bonds[i].a) && ring.includes(m.bonds[i].b) && (ring.indexOf(m.bonds[i].a) - ring.indexOf(m.bonds[i].b) + ring.length) % ring.length in { 1: 1, [ring.length - 1]: 1 });
    if (!r) return null;
    return { x: r.reduce((t, k) => t + P[k].x, 0) / r.length, y: r.reduce((t, k) => t + P[k].y, 0) / r.length };
  };
  const ink: [number, number][] = [];
  m.bonds.forEach((b) => {
    for (let t = 0; t <= 1; t += 0.25) ink.push([P[b.a].x + (P[b.b].x - P[b.a].x) * t, P[b.a].y + (P[b.b].y - P[b.a].y) * t]);
  });
  // Atom letters are ink too, so names never land on an O or an N.
  m.atoms.forEach((a, k) => a.el !== "C" && ink.push([P[k].x - 8, P[k].y], [P[k].x, P[k].y], [P[k].x + 8, P[k].y]));
  const f = formulaOf(m.atoms);
  ink.push([W / 2, H - 16], [W / 2 - 40, H - 16], [W / 2 + 40, H - 16]);

  const entries: PlateEntry[] = [];
  const fromMarks = v.marks.filter((mk) => Number.isInteger(mk.x) && mk.x >= 1 && mk.x <= n);
  if (fromMarks.length)
    fromMarks.slice(0, 10).forEach((mk, i) => {
      const k = mk.x - 1;
      entries.push(entry(`m${i}`, mk.label, mk.detail, P[k].x, P[k].y, ideas, m.atoms[k].el !== "C", [2, 1, 3][i % 3]));
    });
  else
    groups(m).forEach((g, i) => {
      // A named atom (O, N) keeps its letter: the name sits beside it with no dot over it.
      entries.push(entry(`g${i}`, g.label, g.detail, P[g.at].x, P[g.at].y, ideas, m.atoms[g.at].el !== "C", [2, 1, 3][i % 3]));
    });

  const art = (mm: ArtMap) => {
    const X = (k: number) => mm.x(P[k].x), Y = (k: number) => mm.y(P[k].y);
    const gap = 4.5;
    const lines: ReactNode[] = [];
    m.bonds.forEach((b, i) => {
      const o = orders ? orders.get(i)! : b.order;
      let x1 = X(b.a), y1 = Y(b.a), x2 = X(b.b), y2 = Y(b.b);
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      // Stop short of lettered atoms so the letters stay clear.
      const cut = 10;
      if (lettered[b.a]) (x1 += ux * cut), (y1 += uy * cut);
      if (lettered[b.b]) (x2 -= ux * cut), (y2 -= uy * cut);
      const nx = -uy, ny = ux;
      const ln = (ax: number, ay: number, bx: number, by: number, k: string, dash = false) => (
        <line key={k} x1={ax} y1={ay} x2={bx} y2={by} className="visual-ink" strokeWidth="1.75" strokeLinecap="round" strokeDasharray={dash ? "3 3.5" : undefined} />
      );
      if (o === 1) lines.push(ln(x1, y1, x2, y2, `b${i}`));
      else if (o === 3) {
        lines.push(ln(x1, y1, x2, y2, `b${i}`));
        lines.push(ln(x1 + nx * gap, y1 + ny * gap, x2 + nx * gap, y2 + ny * gap, `b${i}a`));
        lines.push(ln(x1 - nx * gap, y1 - ny * gap, x2 - nx * gap, y2 - ny * gap, `b${i}b`));
      } else {
        const c = ringCentre(i);
        const terminal = nb(b.a).length === 1 || nb(b.b).length === 1;
        if (c && o === 2) {
          // Inner line toward the ring centre, a little shorter.
          const side = (mm.x(c.x) - (x1 + x2) / 2) * nx + (mm.y(c.y) - (y1 + y2) / 2) * ny > 0 ? 1 : -1;
          const g = gap * 1.6 * side;
          lines.push(ln(x1, y1, x2, y2, `b${i}`));
          lines.push(ln(x1 + nx * g + ux * 6, y1 + ny * g + uy * 6, x2 + nx * g - ux * 6, y2 + ny * g - uy * 6, `b${i}a`));
        } else if (o === 1.5) {
          lines.push(ln(x1, y1, x2, y2, `b${i}`));
        } else if (terminal || !c) {
          lines.push(ln(x1 + (nx * gap) / 1.3, y1 + (ny * gap) / 1.3, x2 + (nx * gap) / 1.3, y2 + (ny * gap) / 1.3, `b${i}a`));
          lines.push(ln(x1 - (nx * gap) / 1.3, y1 - (ny * gap) / 1.3, x2 - (nx * gap) / 1.3, y2 - (ny * gap) / 1.3, `b${i}b`));
        }
      }
    });
    // Aromatic rings that couldn't be put in Kekulé form get the inner circle instead.
    const circles = orders
      ? []
      : m.rings
          .filter((r) => r.every((k) => m.atoms[k].aromatic))
          .map((r, i) => {
            const cx = r.reduce((t, k) => t + X(k), 0) / r.length, cy = r.reduce((t, k) => t + Y(k), 0) / r.length;
            const rr = Math.min(...r.map((k) => Math.hypot(X(k) - cx, Y(k) - cy))) * 0.58;
            return <circle key={`c${i}`} cx={cx} cy={cy} r={rr} fill="none" className="visual-ink" strokeWidth="1.5" />;
          });
    return (
      <g>
        {lines}
        {circles}
        {m.atoms.map((a, k) => {
          if (!lettered[k]) return null;
          const l = label(k);
          return (
            <text key={`t${k}`} x={X(k) + (l.anchor === "end" ? 6 : -6) * (a.el.length > 1 ? 1.4 : 1)} y={Y(k)} textAnchor={l.anchor as "start" | "end"} dominantBaseline="central" fontSize="16" fontWeight="600" className="visual-name" data-tone={TONE[a.el]}>
              {l.text}
              {l.charge && (
                <tspan dy="-7" fontSize="11">
                  {l.charge}
                </tspan>
              )}
            </text>
          );
        })}
        <text x={mm.x(W / 2)} y={mm.y(H - 14)} textAnchor="middle" dominantBaseline="central" fontSize="13" className="visual-tick" style={{ fontVariantNumeric: "tabular-nums" }}>
          {f.text} · {f.mass.toFixed(2)} g/mol
        </text>
      </g>
    );
  };
  return { plate: { ...plateOf("molecule", title, [0, 0, W, H], "", art), ink }, entries };
}
