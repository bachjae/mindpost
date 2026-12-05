// Chemistry and genetics worked out exactly, shared by the drawings and the checks on AI output.

export const ELEMENTS =
  "H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe".split(" ");
export const NAMES =
  "hydrogen helium lithium beryllium boron carbon nitrogen oxygen fluorine neon sodium magnesium aluminium silicon phosphorus sulfur chlorine argon potassium calcium scandium titanium vanadium chromium manganese iron cobalt nickel copper zinc gallium germanium arsenic selenium bromine krypton rubidium strontium yttrium zirconium niobium molybdenum technetium ruthenium rhodium palladium silver cadmium indium tin antimony tellurium iodine xenon".split(" ");
// Mass number of the most common isotope.
export const MASS = [1, 4, 7, 9, 11, 12, 14, 16, 19, 20, 23, 24, 27, 28, 31, 32, 35, 40, 39, 40, 45, 48, 51, 52, 55, 56, 59, 58, 63, 64, 69, 74, 75, 80, 79, 84, 85, 88, 89, 90, 93, 98, 98, 102, 103, 106, 107, 114, 115, 120, 121, 130, 127, 132];

/** Electrons in each shell. Up to calcium, the 2, 8, 8, 2 rule taught in school; after that, the real filling order. */
export function shells(z: number): number[] {
  if (z <= 20) {
    const out: number[] = [];
    let left = z;
    for (const cap of [2, 8, 8, 2]) {
      if (left <= 0) break;
      out.push(Math.min(cap, left));
      left -= cap;
    }
    return out;
  }
  const order: [number, number][] = [];
  for (let s = 1; s <= 8; s++) for (let n = Math.ceil((s + 1) / 2); n <= s; n++) order.push([n, s - n]);
  const byShell: number[] = [];
  let left = z;
  for (const [n, l] of order) {
    if (left <= 0) break;
    const e = Math.min(left, 2 * (2 * l + 1));
    byShell[n - 1] = (byShell[n - 1] ?? 0) + e;
    left -= e;
  }
  // Chromium, copper, molybdenum, silver and palladium move an s electron into the d shell below.
  const move = { 24: 1, 29: 1, 42: 1, 47: 1, 46: 2 } as Record<number, number>;
  if (move[z]) {
    const n = byShell.length - 1;
    byShell[n] -= move[z];
    byShell[n - 1] += move[z];
    if (!byShell[n]) byShell.pop();
  }
  return byShell.map((e) => e ?? 0);
}



/** "AaBb" → [["A","a"],["B","b"]]: one pair of alleles per gene, in order. */
function genes(parent: string): string[][] | null {
  const s = parent.replace(/[^a-z]/gi, "");
  if (!s || s.length % 2) return null;
  const out: string[][] = [];
  for (let i = 0; i < s.length; i += 2) {
    if (s[i].toLowerCase() !== s[i + 1].toLowerCase()) return null;
    out.push([s[i], s[i + 1]]);
  }
  return out;
}
const tidy = (a: string, b: string) => (a === a.toUpperCase() || b !== b.toUpperCase() ? a + b : b + a);

export function punnett(cross: string) {
  const [l, r] = cross.split(/\s*(?:x|×|\*)\s*/i);
  const a = l && genes(l);
  const b = r && genes(r);
  if (!a || !b || a.length !== b.length || a.length > 2) return null;
  if (a.some((g, i) => g[0].toLowerCase() !== b[i][0].toLowerCase())) return null;
  const gametes = (g: string[][]) => g.reduce<string[]>((acc, pair) => acc.flatMap((x) => [...new Set(pair)].map((al) => x + al)), [""]);
  // A homozygous parent still gets two columns when the other parent has two, so the square stays square.
  const full = (g: string[][]) => g.reduce<string[]>((acc, pair) => acc.flatMap((x) => pair.map((al) => x + al)), [""]);
  const top = full(a);
  const side = full(b);
  const cells = side.map((s) => top.map((t) => Array.from({ length: a.length }, (_, i) => tidy(t[i], s[i])).join("")));
  const count = new Map<string, number>();
  cells.flat().forEach((c) => count.set(c, (count.get(c) ?? 0) + 1));
  const pheno = new Map<string, number>();
  cells.flat().forEach((c) => {
    const p = Array.from({ length: a.length }, (_, i) => (c[2 * i] === c[2 * i].toUpperCase() ? "D" : "r")).join("");
    pheno.set(p, (pheno.get(p) ?? 0) + 1);
  });
  return { top, side, cells, count, pheno, total: top.length * side.length, n: a.length, distinct: [gametes(a), gametes(b)] };
}

