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
