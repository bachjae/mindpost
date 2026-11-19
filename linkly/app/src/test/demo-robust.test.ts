// The demo AI must never crash or return something the app can't use, whatever the notes look like.
import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { TASKS } from "@/lib/ai/schemas";
import { mapsFromExtract } from "@/lib/notebook";
import { linkStatement } from "@/lib/lesson";
import { NOTES } from "./fixtures/study-notes";

const ODD = [
  "short note about cells here",
  "PHOTOSYNTHESIS: PLANTS MAKE GLUCOSE FROM LIGHT. CHLOROPHYLL ABSORBS LIGHT.",
  "La fotosíntesis ocurre en los cloroplastos. La clorofila absorbe la luz y produce energía.",
  "1. 2. 3. 4. 5. 6. 7. 8. 9. 10. 11. 12.",
  "x = y + z\n\na -> b\n\n- - - - -\n:::: ::::",
  "Mitochondria:\nNucleus:\nRibosomes:\nGolgi:",
  "The the the the the the the the the the the the the the the the.",
  Object.values(NOTES).join("\n\n").repeat(8).slice(0, 59_000),
  "Q: What is osmosis?\nA: Water moving across a membrane from low to high solute concentration.\nQ: What is diffusion?\nA: Particles spreading out.",
  "• Heart pumps blood → arteries → capillaries → veins → heart\n• Lungs: gas exchange (O2 in, CO2 out)",
];

describe("demo AI on odd notes", () => {
  it.each(ODD.map((n, i) => [i, n]))("note %i: every task returns valid output", async (_i, notes) => {
    const ex = await runMock("extract", { notes: notes as string });
    expect(TASKS.extract.out.safeParse(ex).success).toBe(true);
    const maps = mapsFromExtract(ex);
    const m = maps[0];
    const cards = await runMock("flashcards", { notes: notes as string, title: ex.title, count: 12, avoid: [] });
    expect(TASKS.flashcards.out.safeParse(cards).success).toBe(true);
    const d = await runMock("diagram", { notes: notes as string, title: m.title, concepts: m.concepts.slice(0, 15).map((c) => ({ label: c.label, description: c.description })), links: m.links.slice(0, 24).map((l) => linkStatement(m, l)) });
    expect(TASKS.diagram.out.safeParse(d).success).toBe(true);
    const chat = await runMock("chat", { notes: notes as string, messages: [{ role: "student", text: "What is the main idea?" }], realAttempts: 0, allowReveal: true });
    expect(TASKS.chat.out.safeParse(chat).success).toBe(true);
    for (const l of m.links.slice(0, 3)) {
      const s = m.concepts.find((c) => c.id === l.source)!, t = m.concepts.find((c) => c.id === l.target)!;
      const q = await runMock("question", { link: { source: { label: s.label }, target: { label: t.label }, type: l.type }, notes: notes as string });
      expect(q.question.length).toBeGreaterThan(10);
    }
  });

  it("reads 60k characters of notes quickly", async () => {
    const t = Date.now();
    await runMock("extract", { notes: ODD[7] });
    expect(Date.now() - t).toBeLessThan(3000);
  });
});
