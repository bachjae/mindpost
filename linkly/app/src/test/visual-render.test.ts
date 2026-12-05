import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactElement } from "react";
import { SAMPLES } from "@/app/lab/diagrams/Lab";
import { VisualZ } from "@/lib/ai/schemas";
import { fitVisual } from "@/components/art/visuals";

describe("every drawn sample renders", () => {
  SAMPLES.forEach((r, i) => {
    const t = r.visual ? VisualZ.parse(r.visual) : null;
    if (!t || ["plate", "map"].includes(t.type)) return;
    it(`${i} ${r.title} (${t.type})`, () => {
      const fit = fitVisual(t, r.title, r.items.map((x) => ({ label: x.label ?? "", detail: x.detail ?? "" })), null);
      expect(fit).not.toBeNull();
      const [, , W, H] = fit!.plate.box;
      const html = renderToStaticMarkup(fit!.plate.art!({ x: (v: number) => v, y: (v: number) => v, s: 1 } as never) as ReactElement);
      expect(html.length).toBeGreaterThan(200);
      expect(html).not.toMatch(/NaN|undefined/);
      for (const e of fit!.entries) {
        expect(Number.isFinite(e.part.x) && Number.isFinite(e.part.y)).toBe(true);
        expect(e.part.x).toBeGreaterThanOrEqual(-1);
        expect(e.part.x).toBeLessThanOrEqual(W + 1);
        expect(e.part.y).toBeGreaterThanOrEqual(-1);
        expect(e.part.y).toBeLessThanOrEqual(H + 1);
      }
      console.log(i, t.type, W.toFixed(0), H.toFixed(0), fit!.entries.map((e) => e.label).join(" | "));
    });
  });
});

describe("every plate sample names its parts", () => {
  SAMPLES.forEach((r) => {
    const t = r.visual ? VisualZ.parse(r.visual) : null;
    if (!t || t.type !== "plate") return;
    it(`${r.title} (${t.plate})`, async () => {
      const { fitPlate, PLATES } = await import("@/components/art/plates");
      const fit = fitPlate(r.title, r.items.map((x) => ({ label: x.label ?? "", detail: x.detail ?? "" })), t.plate);
      expect(fit?.plate.id).toBe(t.plate);
      const missed = r.items.filter((_, i) => !fit!.entries.some((e) => e.item === i)).map((x) => x.label);
      expect(missed).toEqual([]);
      const [bx, by, bw, bh] = fit!.plate.box;
      for (const p of PLATES.find((p) => p.id === t.plate)!.parts) {
        expect(p.x >= bx && p.x <= bx + bw && p.y >= by && p.y <= by + bh, p.id).toBe(true);
      }
    });
  });
  it("finds the new plates from a title alone", async () => {
    const { fitPlate } = await import("@/components/art/plates");
    const pick = (t: string) => fitPlate(t, [])?.plate.id;
    expect(pick("The nephron")).toBe("nephron");
    expect(pick("Meiosis and gametes")).toBe("meiosis");
    expect(pick("Bacteriophage life cycle")).toBe("phage");
    expect(pick("Villi in the ileum")).toBe("villi");
    expect(pick("Optic chiasm lesions")).toBe("optic-pathway");
    expect(pick("Protein synthesis")).toBe("translation");
    expect(pick("Sarcoplasmic reticulum and calcium")).toBe("muscle-fibre");
    expect(pick("Hepatocytes and the liver lobule")).toBe("liver-lobule");
    expect(pick("Spanish translation practice")).toBeUndefined();
    expect(pick("Mitosis")).toBe("mitosis");
  });
});
