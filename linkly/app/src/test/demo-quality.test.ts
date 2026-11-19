// The demo AI (no model connected) reads notes by rule. These pin down that its ideas, connections,
// questions, cards and diagrams make sense on common note styles.
import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { mapsFromExtract } from "@/lib/notebook";
import { linkStatement } from "@/lib/lesson";
import { NOTES } from "./fixtures/study-notes";

async function read(key: keyof typeof NOTES) {
  const out = await runMock("extract", { notes: NOTES[key] });
  const labels = out.maps.flatMap((m) => m.concepts.map((c) => c.label));
  const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from} ${l.type} ${l.to}`));
  return { out, labels, links };
}

describe("demo AI: ideas and connections", () => {
  it("water cycle: defined stages in order, no one-off verbs as ideas", async () => {
    const { out, labels, links } = await read("water");
    expect(out.title).toBe("Water Cycle");
    for (const t of ["Evaporation", "Condensation", "Precipitation", "Runoff", "Infiltration"]) expect(labels).toContain(t);
    for (const junk of ["Heats", "Turns", "Rises", "Cools"]) expect(labels).not.toContain(junk);
    expect(links).toEqual(expect.arrayContaining(["Evaporation produces Water vapor", "Evaporation leads_to Condensation", "Condensation leads_to Precipitation"]));
    expect(links).not.toContain("Evaporation causes Water");
  });

  it("photosynthesis prose: subjects and objects of real sentences", async () => {
    const { labels, links } = await read("photo");
    expect(labels).toEqual(expect.arrayContaining(["Chlorophyll", "Light-dependent reactions", "ATP", "NADPH", "Calvin cycle", "Glucose"]));
    expect(links).toEqual(expect.arrayContaining(["Light-dependent reactions produces ATP", "Calvin cycle requires ATP", "Calvin cycle produces Glucose"]));
    expect(labels).not.toContain("The Calvin");
  });

  it("cell organelles: a heading's parts belong to it; 'contains' points the right way", async () => {
    const { links } = await read("cell");
    expect(links).toEqual(expect.arrayContaining(["Nucleus is_part_of Cell", "Mitochondria is_part_of Cell", "DNA is_part_of Nucleus", "Mitochondria produces ATP", "Ribosomes produces Proteins", "Plant cells similar_to Animal cells"]));
    // "Animal cells have no cell wall" is not a part.
    expect(links).not.toContain("Cell wall is_part_of Animal cells");
  });

  it("economics: trends with the right sign, conditions that lead to results", async () => {
    const { links } = await read("econ");
    expect(links).toEqual(expect.arrayContaining(["Demand increases Price", "Price decreases Quantity demanded", "Price increases Quantity supplied", "Supply leads_to Surplus", "Price floors causes Surplus"]));
  });

  it("history: every listed cause causes the heading's event, 'the war' included", async () => {
    const { links } = await read("history");
    for (const c of ["Militarism", "Alliances", "Imperialism", "Nationalism", "Assassination of Archduke Franz Ferdinand"]) expect(links).toContain(`${c} causes World War I`);
  });

  it("shorthand lecture notes: '=' and '->' define, 'includes' lists parts", async () => {
    const { out, links } = await read("lecture");
    expect(out.title).toBe("Immune system");
    expect(links).toEqual(expect.arrayContaining(["Skin is_part_of Innate immunity", "B cells produces Antibodies"]));
  });

  it("physics: what raises and lowers acceleration", async () => {
    const { links } = await read("physics");
    expect(links).toEqual(expect.arrayContaining(["Force increases Acceleration", "Mass decreases Acceleration", "Friction decreases Net force"]));
  });
});

describe("demo AI: questions, cards and pictures", () => {
  it("questions name ideas the way the notes do, with matching verbs", async () => {
    const q = (from: string, to: string, type: "produces" | "requires") =>
      runMock("question", { link: { source: { label: from }, target: { label: to }, type }, notes: NOTES.photo + "\n" + NOTES.cell, depth: "explain" }).then((r) => r.question);
    expect(await q("Calvin cycle", "ATP", "requires")).toMatch(/^Why does the Calvin cycle need ATP\?/);
    expect(await q("Ribosomes", "Proteins", "produces")).toMatch(/^How do ribosomes produce proteins\?/);
  });

  it("cards ask what ideas are and what they do, and group a heading's causes", async () => {
    const cards = (await runMock("flashcards", { notes: NOTES.history, title: "WWI", count: 12, avoid: [] })).flashcards;
    const fronts = cards.map((c) => c.front);
    expect(fronts).toContain("What is militarism?");
    const causes = cards.find((c) => /causes of World War I/.test(c.front));
    expect(causes?.back).toMatch(/militarism/i);
    expect(fronts.some((f) => /^Fill the gap/.test(f))).toBe(false);
  });

  it("pictures follow the shape of the connections", async () => {
    const kind = async (key: keyof typeof NOTES) => {
      const map = mapsFromExtract(await runMock("extract", { notes: NOTES[key] }))[0];
      const d = await runMock("diagram", {
        notes: NOTES[key],
        title: map.title,
        concepts: map.concepts.map((c) => ({ label: c.label, description: c.description })),
        links: map.links.map((l) => linkStatement(map, l)),
      });
      return d;
    };
    expect((await kind("water")).kind).toBe("cycle");
    expect((await kind("mitosis")).kind).toBe("process");
    expect((await kind("cell")).kind).toBe("hierarchy");
    const ww1 = await kind("history");
    expect(ww1.kind).toBe("cause_effect");
    expect(ww1.items.map((i) => i.label)).toEqual(expect.arrayContaining(["World War I", "Militarism", "Imperialism", "Nationalism"]));
  });
});

describe("demo AI: Talk answers from the map", () => {
  const ask = (key: keyof typeof NOTES, text: string) =>
    runMock("chat", { notes: NOTES[key], messages: [{ role: "student", text }], realAttempts: 0, allowReveal: true }).then((r) => r.message);
  it("lists causes, parts and what an idea does", async () => {
    expect(await ask("history", "What caused World War I?")).toMatch(/^Your notes give 5 causes of World War I: militarism, .*nationalism/);
    expect(await ask("cell", "What are the parts of the cell?")).toMatch(/made up of nucleus, mitochondria/);
    expect(await ask("cell", "What do ribosomes do?")).toMatch(/^Ribosomes produce proteins\./);
    expect(await ask("photo", "What does the Calvin cycle do?")).toMatch(/^The Calvin cycle needs ATP\./);
  });
  it("never quotes a heading as if it were an answer", async () => {
    expect(await ask("history", "Tell me about the assassination")).not.toMatch(/^Causes of World War I/);
  });
});

describe("demo AI: note shorthand", () => {
  it("Q:/A: pairs define the idea asked about", async () => {
    const out = await runMock("extract", { notes: "Q: What is osmosis?\nA: Water moving across a membrane.\nQ: What is diffusion?\nA: Particles spreading out from where there are many." });
    const c = out.maps[0].concepts;
    expect(c.find((x) => x.label === "Osmosis")?.description).toBe("Water moving across a membrane.");
    expect(c.map((x) => x.label)).toContain("Diffusion");
  });
  it("arrows are steps in order", async () => {
    const out = await runMock("extract", { notes: "Circulation\n• Heart pumps blood → arteries → capillaries → veins → heart\n• Lungs: gas exchange (O2 in, CO2 out)" });
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from} ${l.type} ${l.to}`));
    expect(links).toEqual(expect.arrayContaining(["Arteries leads_to Capillaries", "Capillaries leads_to Veins"]));
    expect(out.maps.flatMap((m) => m.concepts.map((c) => c.label))).not.toContain("Heart pumps blood");
  });
  it("ALL-CAPS notes read as ordinary text", async () => {
    const out = await runMock("extract", { notes: "PHOTOSYNTHESIS: PLANTS MAKE GLUCOSE FROM LIGHT. CHLOROPHYLL ABSORBS LIGHT." });
    expect(out.maps[0].concepts.map((c) => c.label)).toEqual(expect.arrayContaining(["Photosynthesis", "Glucose"]));
  });
});

describe("real model replies are filled in from the notes", () => {
  it("Qwen 3 Small's water-cycle maps with no connections get the stated ones", async () => {
    const fs = await import("node:fs");
    const { parseTaskOutput } = await import("@/lib/ai/json");
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const text = fs.readFileSync(new URL("./fixtures/qwen3-small-extract-nolinks.txt", import.meta.url), "utf8");
    const model = parseTaskOutput("extract", text);
    expect(model.maps.every((m) => m.links.length === 0)).toBe(true);
    const out = enrichExtract(model, NOTES.water);
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from} ${l.type} ${l.to}`));
    expect(links).toEqual(expect.arrayContaining(["Evaporation leads_to Condensation", "Condensation leads_to Precipitation"]));
    // Nothing the model wrote is lost.
    for (const m of model.maps) for (const c of m.concepts) expect(out.maps.flatMap((x) => x.concepts.map((y) => y.label))).toContain(c.label);
  });

  it("a model that already connects its ideas is left alone", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    const model = {
      title: "W",
      subject: "S",
      maps: [
        {
          title: "W",
          concepts: ["Evaporation", "Condensation", "Precipitation", "Runoff", "Infiltration"].map(c),
          links: [
            { from: "Evaporation", to: "Condensation", type: "causes" as const },
            { from: "Condensation", to: "Precipitation", type: "causes" as const },
            { from: "Precipitation", to: "Runoff", type: "leads_to" as const },
          ],
        },
      ],
    };
    expect(enrichExtract(model, NOTES.water)).toBe(model);
  });

  it("a model's heading-as-idea and guessed connections are cleaned up (Qwen 3 Tiny, World War I)", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    // What Qwen 3 0.6B returned for these notes, run through the app on a CPU.
    const model = {
      title: "World War I: Causes and Impact",
      subject: "History",
      maps: [
        {
          title: "World War I: Causes and Impact",
          concepts: [c("Causes of World War I"), c("Alliances")],
          links: [
            { from: "Militarism", to: "Alliances", type: "causes" as const },
            { from: "Alliances", to: "Imperialism", type: "causes" as const },
            { from: "Imperialism", to: "Nationalism", type: "causes" as const },
          ],
        },
      ],
    };
    const out = enrichExtract(model, NOTES.history);
    const labels = out.maps.flatMap((m) => m.concepts.map((x) => x.label));
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from} ${l.type} ${l.to}`));
    expect(labels).toEqual(expect.arrayContaining(["World War I", "Militarism", "Alliances", "Imperialism", "Nationalism"]));
    expect(labels).not.toContain("Causes of World War I");
    expect(links).toEqual(expect.arrayContaining(["Militarism causes World War I", "Nationalism causes World War I"]));
    // The model's invented chain is gone.
    expect(links).not.toContain("Militarism causes Alliances");
    expect(links).not.toContain("Imperialism causes Nationalism");
  });
});

describe("Qwen 3 Tiny's photosynthesis maps (four maps of two ideas)", () => {
  it("become one map with the connections the notes state", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    const model = {
      title: "Photosynthesis",
      subject: "Biology",
      maps: [
        { title: "Photosynthesis", concepts: [c("Photosynthesis"), c("Chlorophyll")], links: [{ from: "Photosynthesis", to: "Chlorophyll", type: "causes" as const }] },
        { title: "Light-dependent Reactions", concepts: [c("Light-dependent reactions"), c("ATP and NADPH")], links: [{ from: "Light-dependent reactions", to: "ATP and NADPH", type: "produces" as const }] },
        { title: "Calvin Cycle", concepts: [c("Calvin Cycle"), c("Stroma")], links: [] },
        { title: "Glucose Utilization", concepts: [c("Glucose"), c("Cellulose")], links: [] },
      ],
    };
    const out = enrichExtract(model, NOTES.photo);
    expect(out.maps).toHaveLength(1);
    const links = out.maps[0].links.map((l) => `${l.from} ${l.type} ${l.to}`);
    // Model labels are kept ("Calvin Cycle"); ATP comes in because two stated connections need it.
    expect(links).toEqual(expect.arrayContaining(["Calvin Cycle produces Glucose", "Calvin Cycle requires ATP"]));
  });
});

describe("Qwen 3 Tiny's photosynthesis map (4 ideas, two links that contradict)", () => {
  it("drops the reversed link and adds the core the notes connect", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    const model = {
      title: "Photosynthesis & Plant Functioning",
      subject: "Biology",
      maps: [
        {
          title: "Photosynthesis & Plant Functioning",
          concepts: ["Photosynthesis", "Chlorophyll", "Light-dependent reactions", "Water molecules"].map(c),
          links: [
            { from: "Photosynthesis", to: "Chlorophyll", type: "causes" as const },
            { from: "Chlorophyll", to: "Photosynthesis", type: "produces" as const },
          ],
        },
      ],
    };
    const out = enrichExtract(model, NOTES.photo);
    const labels = out.maps[0].concepts.map((x) => x.label);
    const links = out.maps[0].links.map((l) => `${l.from} ${l.type} ${l.to}`);
    expect(links).not.toContain("Chlorophyll produces Photosynthesis");
    expect(labels).toEqual(expect.arrayContaining(["Calvin cycle", "ATP", "Glucose"]));
    expect(links).toEqual(expect.arrayContaining(["Light-dependent reactions produces ATP", "Calvin cycle produces Glucose"]));
  });
});

describe("qwen3:0.6b via Ollama, World War I (links the notes never make)", () => {
  it("drops the made-up links and adds the stated ones", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    const model = {
      title: "WWI",
      subject: "History",
      maps: [
        {
          title: "WWI",
          concepts: ["Militarism", "Alliances", "Imperialism", "Nationalism"].map(c),
          links: [
            { from: "Militarism", to: "Alliances", type: "causes" as const },
            { from: "Alliances", to: "Imperialism", type: "is_part_of" as const },
            { from: "Imperialism", to: "Nationalism", type: "is_a" as const },
            { from: "Nationalism", to: "Alliances", type: "is_a" as const },
            { from: "Imperialism", to: "Militarism", type: "causes" as const },
          ],
        },
      ],
    };
    const out = enrichExtract(model, NOTES.history);
    const links = out.maps.flatMap((m) => m.links.map((l) => `${l.from} ${l.type} ${l.to}`));
    expect(links).not.toContain("Alliances is_part_of Imperialism");
    expect(links).not.toContain("Imperialism is_a Nationalism");
    expect(links).toEqual(expect.arrayContaining(["Militarism causes World War I", "Imperialism causes World War I"]));
  });

  it("keeps links the notes support across neighbouring sentences, and ones it can't judge", async () => {
    const { enrichExtract } = await import("@/lib/ai/heuristics");
    const c = (label: string) => ({ label, description: "d", sourceQuote: "q" });
    // "These reactions produce ATP" follows the sentence naming the light-dependent reactions.
    const model = {
      title: "P",
      subject: "B",
      maps: [
        {
          title: "P",
          concepts: ["Light-dependent reactions", "ATP", "Calvin cycle", "Glucose", "Sunshine power"].map(c),
          links: [
            { from: "Light-dependent reactions", to: "ATP", type: "produces" as const },
            { from: "Calvin cycle", to: "Glucose", type: "produces" as const },
            { from: "Sunshine power", to: "ATP", type: "causes" as const },
          ],
        },
      ],
    };
    const links = enrichExtract(model, NOTES.photo).maps[0].links.map((l) => `${l.from} ${l.type} ${l.to}`);
    expect(links).toEqual(expect.arrayContaining(["Light-dependent reactions produces ATP", "Calvin cycle produces Glucose", "Sunshine power causes ATP"]));
  });
});
