import { describe, expect, it } from "vitest";
import { formulaOf, molecule, parseSmiles } from "@/lib/visual/smiles";

const MOLS: Record<string, [string, string]> = {
  ethanol: ["CCO", "C₂H₆O"],
  benzene: ["c1ccccc1", "C₆H₆"],
  aceticAcid: ["CC(=O)O", "C₂H₄O₂"],
  caffeine: ["Cn1cnc2c1c(=O)n(C)c(=O)n2C", "C₈H₁₀N₄O₂"],
  aspirin: ["CC(=O)Oc1ccccc1C(=O)O", "C₉H₈O₄"],
  naphthalene: ["c1ccc2ccccc2c1", "C₁₀H₈"],
  glucose: ["OCC1OC(O)C(O)C(O)C1O", "C₆H₁₂O₆"],
  alanine: ["C[C@@H](C(=O)O)N", "C₃H₇NO₂"],
  ammonium: ["[NH4+]", "H₄N⁺"],
  acetylene: ["C#C", "C₂H₂"],
  cholesterolCore: ["C1CCC2C(C1)CCC1C2CCC2CCCC12", "C₁₇H₂₈"],
  pyridine: ["c1ccncc1", "C₅H₅N"],
  pyrrole: ["c1cc[nH]c1", "C₄H₅N"],
};

describe("smiles", () => {
  for (const [name, [smi, f]] of Object.entries(MOLS)) {
    it(`${name}: formula and clean layout`, () => {
      const p = parseSmiles(smi)!;
      expect(p).not.toBeNull();
      expect(formulaOf(p.atoms).text).toBe(f);
      const m = molecule(smi)!;
      for (const b of m.bonds) {
        const d = Math.hypot(m.xy[b.a].x - m.xy[b.b].x, m.xy[b.a].y - m.xy[b.b].y);
        expect(d, `${name} bond ${b.a}-${b.b}`).toBeGreaterThan(0.8);
        expect(d, `${name} bond ${b.a}-${b.b}`).toBeLessThan(1.25);
      }
      for (let a = 0; a < m.xy.length; a++)
        for (let b = a + 1; b < m.xy.length; b++) {
          const d = Math.hypot(m.xy[a].x - m.xy[b].x, m.xy[a].y - m.xy[b].y);
          expect(d, `${name} atoms ${a},${b}`).toBeGreaterThan(0.7);
        }
    });
  }
  it("rejects nonsense", () => {
    expect(parseSmiles("C1CC")).toBeNull();
    expect(parseSmiles("hello")).toBeNull();
    expect(parseSmiles("C)C")).toBeNull();
  });
});
