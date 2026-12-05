import { describe, expect, it } from "vitest";
import { punnett, shells } from "@/lib/visual/chem";
import { compile2 } from "@/lib/visual/expr";
import { visualIssues } from "@/lib/ai/json";
import { VisualZ } from "@/lib/ai/schemas";

const v = (x: object) => VisualZ.parse(x);

describe("chemistry and genetics", () => {
  it("fills shells", () => {
    expect(shells(8)).toEqual([2, 6]);
    expect(shells(11)).toEqual([2, 8, 1]);
    expect(shells(20)).toEqual([2, 8, 8, 2]);
    expect(shells(26)).toEqual([2, 8, 14, 2]);
    expect(shells(29)).toEqual([2, 8, 18, 1]);
  });
  it("works out a dihybrid cross", () => {
    const p = punnett("AaBb x AaBb")!;
    expect(p.total).toBe(16);
    expect([...p.pheno.values()].sort((a, b) => b - a)).toEqual([9, 3, 3, 1]);
    expect(punnett("Aa x aa")!.total).toBe(4);
    expect(punnett("hello")).toBeNull();
  });
  it("reads a slope in x and y", () => {
    expect(compile2("x - y")!(3, 1)).toBe(2);
    expect(compile2("y(1 - y/4)")!(0, 2)).toBe(1);
  });
  it("checks the new visual types", () => {
    expect(visualIssues(v({ type: "molecule", formula: "C1CC" }))[0]).toMatch(/SMILES/);
    expect(visualIssues(v({ type: "molecule", formula: "CCO", marks: [{ label: "OH", x: 9, y: 0 }] }))[0]).toMatch(/atom's number/);
    expect(visualIssues(v({ type: "molecule", formula: "CCO" }))).toEqual([]);
    expect(visualIssues(v({ type: "atom", formula: "Unobtainium" }))[0]).toMatch(/element/);
    expect(visualIssues(v({ type: "atom", formula: "sodium" }))).toEqual([]);
    expect(visualIssues(v({ type: "punnett", formula: "Aa x Aa" }))).toEqual([]);
    expect(visualIssues(v({ type: "network", marks: [{ label: "A", x: 0, y: 0 }, { label: "B", x: 0, y: 0 }], lines: [{ kind: "edge", through: ["A", "C"] }] }))[0]).toMatch(/C/);
    expect(visualIssues(v({ type: "plot", formula: "dy/dx = x - y" }))).toEqual([]);
  });
});
