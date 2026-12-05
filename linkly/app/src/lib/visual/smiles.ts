// SMILES → atoms, bonds and 2D coordinates for a skeletal formula.
// Covers what textbooks draw: the organic subset (B C N O P S F Cl Br I), bracket atoms with charge and H
// count, single/double/triple/aromatic bonds, branches and ring closures. Layout follows the usual
// depiction recipe (as in RDKit's and CDK's coordinate generators): rings as regular polygons, fused rings
// sharing an edge, chains as 120° zigzags, triple bonds straight, then a short clean-up of clashes.

export type Atom = { el: string; aromatic: boolean; charge: number; h: number; bracket: boolean };
export type Bond = { a: number; b: number; order: number }; // order 1, 2, 3 or 1.5 (aromatic)
export type Mol = { atoms: Atom[]; bonds: Bond[]; rings: number[][]; xy: { x: number; y: number }[] };

const ORGANIC = ["Cl", "Br", "B", "C", "N", "O", "P", "S", "F", "I"];
const AROM = ["b", "c", "n", "o", "p", "s"];
const VALENCE: Record<string, number[]> = { B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1], Br: [1], I: [1] };
export const MASS: Record<string, number> = { H: 1.008, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Na: 22.99, Mg: 24.305, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078, Fe: 55.845, Cu: 63.546, Zn: 65.38, Br: 79.904, I: 126.904 };

export function parseSmiles(src: string): { atoms: Atom[]; bonds: Bond[] } | null {
  const s = src.trim();
  if (!s || s.length > 160 || /[.*%]/.test(s.replace(/%\d\d/g, ""))) return null;
  const atoms: Atom[] = [];
  const bonds: Bond[] = [];
  const stack: number[] = [];
  const open = new Map<number, { at: number; order: number | null }>();
  let prev = -1;
  let pending: number | null = null;
  let i = 0;
  const add = (a: Atom) => {
    atoms.push(a);
    const k = atoms.length - 1;
    if (prev >= 0) bonds.push({ a: prev, b: k, order: pending ?? (a.aromatic && atoms[prev].aromatic ? 1.5 : 1) });
    pending = null;
    prev = k;
  };
  while (i < s.length) {
    const c = s[i];
    if (c === "(") {
      if (prev < 0) return null;
      stack.push(prev);
      i++;
    } else if (c === ")") {
      if (!stack.length) return null;
      prev = stack.pop()!;
      i++;
    } else if ("-=#:/\\".includes(c)) {
      pending = c === "=" ? 2 : c === "#" ? 3 : c === ":" ? 1.5 : 1;
      i++;
    } else if (/\d|%/.test(c)) {
      let n: number;
      if (c === "%") {
        n = Number(s.slice(i + 1, i + 3));
        i += 3;
      } else {
        n = Number(c);
        i++;
      }
      if (prev < 0 || !Number.isFinite(n)) return null;
      const o = open.get(n);
      if (o) {
        if (o.at === prev) return null;
        const order = pending ?? o.order ?? (atoms[o.at].aromatic && atoms[prev].aromatic ? 1.5 : 1);
        bonds.push({ a: o.at, b: prev, order });
        open.delete(n);
      } else open.set(n, { at: prev, order: pending });
      pending = null;
    } else if (c === "[") {
      const end = s.indexOf("]", i);
      if (end < 0) return null;
      const m = /^\d*([A-Z][a-z]?|[bcnops]|se|as)(@{0,2})(?:H(\d?))?([+-]+\d*)?(?::\d+)?$/.exec(s.slice(i + 1, end));
      if (!m) return null;
      const aromatic = /^[a-z]/.test(m[1]);
      const el = aromatic ? m[1][0].toUpperCase() + m[1].slice(1) : m[1];
      let charge = 0;
      if (m[4]) {
        const sign = m[4][0] === "+" ? 1 : -1;
        const digits = m[4].replace(/[+-]/g, "");
        charge = sign * (digits ? Number(digits) : m[4].length);
      }
      add({ el, aromatic, charge, h: m[3] !== undefined ? (m[3] === "" ? 1 : Number(m[3])) : 0, bracket: true });
      i = end + 1;
    } else {
      const two = s.slice(i, i + 2);
      const org = ORGANIC.find((o) => s.startsWith(o, i));
      if (org && !(org === "B" && two === "Br") && !(org === "C" && two === "Cl")) {
        add({ el: org, aromatic: false, charge: 0, h: -1, bracket: false });
        i += org.length;
      } else if (AROM.includes(c)) {
        add({ el: c.toUpperCase(), aromatic: true, charge: 0, h: -1, bracket: false });
        i++;
      } else return null;
    }
  }
  if (open.size || stack.length || !atoms.length) return null;
  // Implicit hydrogens: the smallest normal valence that fits the bonds.
  atoms.forEach((a, k) => {
    if (a.h >= 0) return;
    const mine = bonds.filter((b) => b.a === k || b.b === k);
    const arom = mine.filter((b) => b.order === 1.5).length;
    let used = mine.reduce((t, b) => t + (b.order === 1.5 ? 0 : b.order), 0) + arom;
    if (a.aromatic && arom >= 2) {
      // Aromatic C/B give one electron to the ring's π system; aromatic N, O, S carry no H unless written [nH].
      if (a.el !== "C" && a.el !== "B") return void (a.h = 0);
      used += 1;
    }
    const v = (VALENCE[a.el] ?? [0]).find((x) => x >= used) ?? used;
    a.h = Math.max(0, v - used);
  });
  return { atoms, bonds };
}

/** Molecular formula in Hill order (C, H, then alphabetical), with subscript digits. */
export function formulaOf(atoms: Atom[]): { text: string; mass: number } {
  const n: Record<string, number> = {};
  let charge = 0;
  for (const a of atoms) {
    n[a.el] = (n[a.el] ?? 0) + 1;
    if (a.h) n.H = (n.H ?? 0) + a.h;
    charge += a.charge;
  }
  const keys = Object.keys(n).sort((a, b) => (n.C ? (a === "C" ? -1 : b === "C" ? 1 : a === "H" ? -1 : b === "H" ? 1 : 0) : 0) || a.localeCompare(b));
  const sub = (k: number) => String(k).replace(/\d/g, (d) => "₀₁₂₃₄₅₆₇₈₉"[+d]);
  const text = keys.map((k) => k + (n[k] > 1 ? sub(n[k]) : "")).join("") + (charge ? (Math.abs(charge) > 1 ? sub(Math.abs(charge)).replace(/./g, (d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"["₀₁₂₃₄₅₆₇₈₉".indexOf(d)]) : "") + (charge > 0 ? "⁺" : "⁻") : "");
  const mass = keys.reduce((t, k) => t + (MASS[k] ?? 0) * n[k], 0);
  return { text, mass };
}

/** Smallest set of rings: for each ring-closing bond, the shortest cycle through it (BFS without that bond). */
function findRings(nAtoms: number, bonds: Bond[]): number[][] {
  const adj: number[][] = Array.from({ length: nAtoms }, () => []);
  bonds.forEach((b) => (adj[b.a].push(b.b), adj[b.b].push(b.a)));
  // Spanning tree from atom 0 (and every other component) to find the closing bonds.
  const seen = new Array(nAtoms).fill(false);
  const tree = new Set<string>();
  for (let r = 0; r < nAtoms; r++) {
    if (seen[r]) continue;
    seen[r] = true;
    const q = [r];
    while (q.length) {
      const u = q.shift()!;
      for (const w of adj[u])
        if (!seen[w]) {
          seen[w] = true;
          tree.add(`${Math.min(u, w)}-${Math.max(u, w)}`);
          q.push(w);
        }
    }
  }
  const rings: number[][] = [];
  for (const b of bonds) {
    if (tree.has(`${Math.min(b.a, b.b)}-${Math.max(b.a, b.b)}`)) continue;
    const from = new Map<number, number>([[b.a, -1]]);
    const q = [b.a];
    while (q.length && !from.has(b.b)) {
      const u = q.shift()!;
      for (const w of adj[u]) {
        if (from.has(w) || (u === b.a && w === b.b)) continue;
        from.set(w, u);
        q.push(w);
      }
    }
    if (!from.has(b.b)) continue;
    const path: number[] = [];
    for (let u = b.b; u !== -1; u = from.get(u)!) path.push(u);
    rings.push(path);
  }
  return rings.sort((a, b) => a.length - b.length);
}

const D = 1; // bond length

export function layoutMol(atoms: Atom[], bonds: Bond[]): Mol {
  const n = atoms.length;
  const rings = findRings(n, bonds);
  const adj: number[][] = Array.from({ length: n }, () => []);
  bonds.forEach((b) => (adj[b.a].push(b.b), adj[b.b].push(b.a)));
  const order = (a: number, b: number) => bonds.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a))?.order ?? 1;
  const xy: ({ x: number; y: number } | null)[] = new Array(n).fill(null);
  const ringDone = new Array(rings.length).fill(false);
  const inRing = (k: number) => rings.some((r) => r.includes(k));
  const polygon = (m: number) => (D / 2) / Math.sin(Math.PI / m); // circumradius

  /** Place a whole ring. Already-placed atoms of it (0, 1 or 2 in a row) fix where it goes. */
  const placeRing = (ri: number, from?: number) => {
    const ring = rings[ri];
    const m = ring.length;
    const R = polygon(m);
    const placed = ring.map((k, j) => (xy[k] ? j : -1)).filter((j) => j >= 0);
    let cx: number, cy: number, a0: number, start: number, dir: number;
    if (placed.length >= 2) {
      // Fused: find two placed neighbours in ring order and build on the far side of the shared edge.
      const j = placed.find((p) => xy[ring[(p + 1) % m]]) ?? placed[0];
      const k = (j + 1) % m;
      const A = xy[ring[j]]!, B = xy[ring[k]]!;
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
      // Side: away from the centroid of the other placed atoms near this edge.
      const others = adj[ring[j]].concat(adj[ring[k]]).filter((q) => xy[q] && q !== ring[j] && q !== ring[k]);
      let nx = -(B.y - A.y), ny = B.x - A.x;
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      if (others.length) {
        const ox = others.reduce((t, q) => t + xy[q]!.x, 0) / others.length, oy = others.reduce((t, q) => t + xy[q]!.y, 0) / others.length;
        if ((ox - mx) * nx + (oy - my) * ny > 0) (nx = -nx), (ny = -ny);
      }
      const apo = (D / 2) / Math.tan(Math.PI / m);
      cx = mx + nx * apo;
      cy = my + ny * apo;
      a0 = Math.atan2(A.y - cy, A.x - cx);
      const aB = Math.atan2(B.y - cy, B.x - cx);
      let dd = aB - a0;
      while (dd > Math.PI) dd -= 2 * Math.PI;
      while (dd < -Math.PI) dd += 2 * Math.PI;
      dir = dd > 0 ? 1 : -1;
      start = j;
    } else if (placed.length === 1) {
      // Spiro or attached by a bond: centre lies outward from where the ring is entered.
      start = placed[0];
      const P = xy[ring[start]]!;
      let ux: number, uy: number;
      const outs = adj[ring[start]].filter((q) => xy[q] && !ring.includes(q));
      if (outs.length) {
        ux = outs.reduce((t, q) => t + (P.x - xy[q]!.x), 0);
        uy = outs.reduce((t, q) => t + (P.y - xy[q]!.y), 0);
      } else (ux = 1), (uy = 0);
      const l = Math.hypot(ux, uy) || 1;
      cx = P.x + (ux / l) * R;
      cy = P.y + (uy / l) * R;
      a0 = Math.atan2(P.y - cy, P.x - cx);
      dir = 1;
    } else {
      // First ring: flat-topped, centred where `from` points, or at the origin.
      start = 0;
      cx = 0;
      cy = 0;
      a0 = Math.PI / 2 + (m % 2 ? 0 : Math.PI / m);
      dir = 1;
      if (from !== undefined && xy[from]) {
        cx = xy[from]!.x + R + D;
        cy = xy[from]!.y;
      }
    }
    for (let t = 0; t < m && placed.length < 2; t++) {
      const k = ring[(start + t * dir + m * 2) % m];
      if (xy[k]) continue;
      const ang = a0 + (t * 2 * Math.PI) / m;
      xy[k] = { x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R };
    }
    // Fused: ring position (start + t) sits t steps round from the shared edge, in the edge's direction.
    if (placed.length >= 2) {
      for (let t = 0; t < m; t++) {
        const k = ring[(start + t) % m];
        const ang = a0 + dir * ((t * 2 * Math.PI) / m);
        if (!placed.includes((start + t) % m)) xy[k] = { x: cx + Math.cos(ang) * R, y: cy + Math.sin(ang) * R };
      }
    }
    ringDone[ri] = true;
  };

  const turn = new Array(n).fill(1);
  const place = (root: number) => {
    const rr = rings.findIndex((r) => r.includes(root));
    if (rr >= 0) placeRing(rr);
    else xy[root] = { x: 0, y: 0 };
    const q = [root];
    // Keep fused systems together: whenever an atom of an unplaced ring is placed, place its ring.
    const growRings = () => {
      let again = true;
      while (again) {
        again = false;
        rings.forEach((r, ri) => {
          if (!ringDone[ri] && r.some((k) => xy[k])) {
            placeRing(ri);
            r.forEach((k) => q.push(k));
            again = true;
          }
        });
      }
    };
    growRings();
    const visited = new Set<number>();
    while (q.length) {
      const u = q.shift()!;
      if (visited.has(u)) continue;
      visited.add(u);
      const P = xy[u]!;
      const kids = adj[u].filter((w) => !xy[w]);
      if (!kids.length) {
        adj[u].forEach((w) => !visited.has(w) && q.push(w));
        continue;
      }
      const done = adj[u].filter((w) => xy[w]);
      // Direction away from the placed neighbours.
      let bx = done.reduce((t, w) => t + (P.x - xy[w]!.x), 0), by = done.reduce((t, w) => t + (P.y - xy[w]!.y), 0);
      if (Math.hypot(bx, by) < 1e-6) (bx = 1), (by = 0);
      const base = Math.atan2(by, bx);
      const angles: number[] = [];
      const linear = done.length === 1 && (order(u, done[0]) === 3 || kids.some((w) => order(u, w) === 3) || (order(u, done[0]) === 2 && kids.length === 1 && order(u, kids[0]) === 2));
      if (done.length === 0) kids.forEach((_, i) => angles.push((i * 2 * Math.PI) / kids.length));
      else if (linear && kids.length === 1) angles.push(base);
      else if (done.length === 1 && !inRing(u)) {
        const prevTurn = turn[done[0]];
        if (kids.length === 1) {
          turn[u] = -prevTurn;
          angles.push(base + (Math.PI / 3) * turn[u]);
        } else if (kids.length === 2) angles.push(base + Math.PI / 3, base - Math.PI / 3);
        else kids.forEach((_, i) => angles.push(base - Math.PI / 2 + (i * Math.PI) / (kids.length - 1)));
      } else {
        const spread = kids.length === 1 ? 0 : done.length >= 2 ? Math.PI / 3 : (2 * Math.PI) / 3;
        kids.forEach((_, i) => angles.push(base + (kids.length === 1 ? 0 : -spread / 2 + (i * spread) / (kids.length - 1))));
      }
      kids.forEach((w, i) => {
        const a = angles[i] ?? base;
        xy[w] = { x: P.x + Math.cos(a) * D, y: P.y + Math.sin(a) * D };
        turn[w] = turn[u];
        q.push(w);
      });
      growRings();
      adj[u].forEach((w) => !visited.has(w) && q.push(w));
    }
  };
  // Start from the biggest ring system if there is one, so it sits in the middle.
  let first = 0;
  if (rings.length) {
    const count = new Array(n).fill(0);
    rings.forEach((r) => r.forEach((k) => count[k]++));
    first = rings[0][0];
    for (let k = 0; k < n; k++) if (count[k] > count[first]) first = k;
  }
  place(first);
  for (let k = 0; k < n; k++) if (!xy[k]) place(k);

  // Clean-up: push apart non-bonded atoms that landed on top of each other (chains folding back).
  const pos = xy as { x: number; y: number }[];
  const fixed = new Set(rings.flat());
  for (let it = 0; it < 60; it++) {
    let moved = false;
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        if (adj[a].includes(b)) continue;
        const dx = pos[b].x - pos[a].x, dy = pos[b].y - pos[a].y;
        const d = Math.hypot(dx, dy);
        if (d >= 0.75 * D) continue;
        const push = (0.75 * D - d) / 2 + 0.01;
        const ux = d > 1e-6 ? dx / d : 1, uy = d > 1e-6 ? dy / d : 0;
        if (!fixed.has(a)) (pos[a].x -= ux * push), (pos[a].y -= uy * push);
        if (!fixed.has(b)) (pos[b].x += ux * push), (pos[b].y += uy * push);
        moved = true;
      }
    if (!moved) break;
  }
  return { atoms, bonds, rings, xy: pos };
}

export function molecule(src: string): Mol | null {
  const p = parseSmiles(src);
  if (!p || p.atoms.length > 60) return null;
  return layoutMol(p.atoms, p.bonds);
}
