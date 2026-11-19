// What small on-device models actually send back, and how the app turns it into diagrams and flashcards.
// The fixtures are real replies from Qwen 3 1.7B (the on-device model) to Linkly's own prompts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { askWithRetries, closeTruncated, conform, extractJson, parseTaskOutput, qualityIssues, schemaFor, usableCard } from "@/lib/ai/json";
import { readPlainNotes } from "@/lib/ai/local/run";
import { runMock } from "@/lib/ai/mock";
import { demoNotebook } from "@/lib/demo";
import { diagramFromMap, diagramStamp, finishDiagram, topicDiagram } from "@/lib/diagram";
import type { Diagram } from "@/lib/types";

const fixture = (name: string) => readFileSync(join(__dirname, "fixtures", name), "utf8");

describe("Qwen 3 diagram reply (cause and effect with no arrows)", () => {
  const text = fixture("qwen3-diagram-photosynthesis.txt");
  it("is valid JSON but fails the quality check, so the model is asked again", () => {
    const out = parseTaskOutput("diagram", text);
    expect(out.kind).toBe("cause_effect");
    expect(out.edges).toEqual([]);
    expect(qualityIssues("diagram", out).join(" ")).toMatch(/needs "edges"/);
    expect(() => parseTaskOutput("diagram", text, { strict: true })).toThrow(/incomplete/);
  });
  it("gets its arrows from the topic's own connections instead of collapsing into a list", () => {
    const nb = demoNotebook();
    const d = finishDiagram(nb.maps[0], parseTaskOutput("diagram", text))!;
    expect(d.kind).toBe("cause_effect");
    expect(d.edges.length).toBeGreaterThanOrEqual(3);
    expect(d.edges).toContainEqual(expect.objectContaining({ from: "Water", to: "Oxygen" }));
  });
});

describe("Qwen 3 Tiny notes reply (one idea per map)", () => {
  it("becomes one map that can be studied instead of being rejected", () => {
    const out = parseTaskOutput("extract", fixture("qwen3-tiny-extract-water.txt"));
    expect(out.maps).toHaveLength(1);
    expect(out.maps[0].concepts.map((c) => c.label)).toEqual(["Evaporation", "Condensation", "Precipitation", "Runoff", "Infiltration", "Transpiration", "Sunlight"]);
    expect(out.maps[0].links).toContainEqual({ from: "Condensation", to: "Precipitation", type: "causes" });
  });
  it("folds lone ideas into the map before them in longer notes", () => {
    const c = (label: string) => ({ label, description: label, sourceQuote: label });
    const map = (title: string, n: number) => ({ title, concepts: Array.from({ length: n }, (_, i) => c(`${title}${i}`)), links: [] });
    const out = parseTaskOutput("extract", JSON.stringify({ title: "t", subject: "s", maps: [map("A", 1), map("B", 6), map("C", 1), map("D", 7)] }));
    expect(out.maps.map((m) => m.concepts.length)).toEqual([8, 7]);
  });
});

describe("Qwen 3 Small notes reply (no connections at all)", () => {
  it("is asked again, since a map without connections can't be studied", () => {
    const text = fixture("qwen3-small-extract-nolinks.txt");
    const out = parseTaskOutput("extract", text);
    expect(out.maps.every((m) => m.links.length === 0)).toBe(true);
    expect(() => parseTaskOutput("extract", text, { strict: true })).toThrow(/needs "links"/);
  });
});

describe("Qwen 3 Tiny flashcards reply (a stray quote after every question)", () => {
  it("is read instead of thrown away", () => {
    const out = parseTaskOutput("flashcards", fixture("qwen3-tiny-flashcards-water.txt"));
    expect(out.flashcards).toHaveLength(8);
    expect(out.flashcards[0]).toEqual({ front: "What is evaporation?", back: expect.stringMatching(/^Evaporation is/) });
  });
  it("other slips: trailing commas and line breaks inside strings; empty strings stay empty", () => {
    expect(extractJson('{"a": ["x", "y",], "b": "line one\nline two",}'.replace("\\n", "\n"))).toEqual({ a: ["x", "y"], b: "line one\nline two" });
    expect(extractJson('{"icon": "", "list": ["", "z"], "q": "Why?""}')).toEqual({ icon: "", list: ["", "z"], q: "Why?" });
  });
});

describe("copied templates", () => {
  it("cards that repeat the instructions' pattern are dropped; real X and Y variables stay", () => {
    expect(usableCard({ front: "What is X?", back: "Antigens are..." })).toBe(false);
    expect(usableCard({ front: "How does X affect Y?", back: "..." })).toBe(false);
    expect(usableCard({ front: "What does X stand for in a regression?", back: "The predictor." })).toBe(true);
  });
  it("headings written as '## Title:' and '## ## Part' are read", () => {
    expect(readPlainNotes("## Title: How Vaccines Work\n## Subject: Biology\n\n## ## Antigens\n- Antigen: a marker.")).toEqual({ title: "How Vaccines Work", subject: "Biology", notes: "## Antigens\n- Antigen: a marker." });
  });
  it("a placeholder title counts as no title", () => {
    expect(readPlainNotes("Title: <a vaccine note title, max 6 words>\nSubject: <vaccines>\n\n## A\n- b")).toMatchObject({ title: "", subject: "" });
  });
});

describe("Qwen 3 study set reply", () => {
  it("is far shorter than asked: the notes alone fail the check and are asked for again", () => {
    const out = parseTaskOutput("generate", fixture("qwen3-generate-vaccines.txt"));
    expect(qualityIssues("generate", out).join(" ")).toMatch(/too short/);
  });
  it("on-device notes come back as plain text with a title and subject", () => {
    const out = readPlainNotes("Title: How Vaccines Work\nSubject: **Biology**\n\n## Antigens\n- Antigen: a molecule the immune system recognises.");
    expect(out).toEqual({ title: "How Vaccines Work", subject: "Biology", notes: "## Antigens\n- Antigen: a molecule the immune system recognises." });
  });
});

describe("repairing slightly-off replies", () => {
  const item = { label: "A", detail: "d", icon: "", parent: "", when: "", value: "", row: 0, col: 0 };
  it("maps loose enum words to real options, and blanks to a neutral one", () => {
    const d = conform(schemaFor("diagram"), {
      kind: "Cause and effect",
      items: [{ ...item, side: "" }, { ...item, label: "B", side: "shared" }],
      trends: [{ quantity: "q", across: "increase", down: "", why: "" }],
      curves: [{ name: "c", shape: "linear", why: "" }],
    }) as Diagram;
    expect(d.kind).toBe("cause_effect");
    expect(d.items.map((i) => i.side)).toEqual(["both", "both"]);
    expect(d.trends[0]).toMatchObject({ across: "increases", down: "none" });
    expect(d.curves[0].shape).toBe("rising");
  });
  it("reads renamed fields and bare strings", () => {
    const cards = parseTaskOutput("flashcards", JSON.stringify({ cards: [{ question: "What is ATP?", answer: "The cell's energy carrier." }] }));
    expect(cards.flashcards).toEqual([{ front: "What is ATP?", back: "The cell's energy carrier." }]);
    const d = parseTaskOutput("diagram", JSON.stringify({ kind: "process", title: "t", caption: "c", steps: ["Mix", "Heat", "Cool"] }));
    expect(d.items.map((i) => i.label)).toEqual(["Mix", "Heat", "Cool"]);
    const notes = parseTaskOutput("generate", JSON.stringify({ title: "t", subject: "s", notes: ["## A", "- b"] }));
    expect(notes.notes).toBe("## A\n- b");
  });
  it("keeps the finished part of a reply that was cut off", () => {
    expect(extractJson('{"flashcards":[{"front":"a","back":"b"},{"front":"c","back":"d"},{"fro')).toEqual({ flashcards: [{ front: "a", back: "b" }, { front: "c", back: "d" }] });
    const long = `{"title":"t","notes":"## A\\n- ${"word ".repeat(80)}`;
    expect((closeTruncated(long) as { notes: string }).notes).toMatch(/^## A\n- word/);
  });
});

describe("askWithRetries", () => {
  it("says what was missing, and uses the most complete reply if the model never gets there", async () => {
    const asked: (string | null)[] = [];
    const weak = JSON.stringify({ kind: "cause_effect", title: "t", caption: "c", items: [{ label: "A", detail: "a" }, { label: "B", detail: "b" }] });
    const out = await askWithRetries("diagram", {}, async (retry) => {
      asked.push(retry?.problem ?? null);
      return weak;
    });
    expect(asked[0]).toBeNull();
    expect(asked[1]).toMatch(/needs "edges"/);
    expect(out.kind).toBe("cause_effect");
  });
  it("a tree where every idea is its own parent is asked for again", () => {
    const d = conform(schemaFor("diagram"), { kind: "hierarchy", title: "t", caption: "c", items: ["A", "B", "C"].map((l) => ({ label: l, detail: l, parent: l })) }) as Diagram;
    expect(qualityIssues("diagram", d).join(" ")).toMatch(/needs "parent"/);
  });
  it("asks for more flashcards when far fewer were written", async () => {
    const replies = [JSON.stringify({ flashcards: [{ front: "a", back: "b" }] }), JSON.stringify({ flashcards: Array.from({ length: 8 }, (_, i) => ({ front: `q${i}`, back: "a" })) })];
    const out = await askWithRetries("flashcards", { count: 12 }, async (_r, i) => replies[i]);
    expect(out.flashcards).toHaveLength(8);
  });
});

describe("finishDiagram", () => {
  const map = demoNotebook().maps[0];
  const base = diagramFromMap(map);
  it("matches labels loosely and drops arrows that point at nothing", () => {
    const d = finishDiagram(map, { ...base, kind: "cause_effect", edges: [{ from: "sunlight", to: "the glucose", label: "powers", why: "" }, { from: "Moon", to: "Water", label: "x", why: "" }] })!;
    expect(d.edges).toEqual([{ from: "Sunlight", to: "Glucose", label: "powers", why: "" }]);
  });
  it("an arrow labelled with the template's name gets a real verb", () => {
    const d = finishDiagram(map, { ...base, kind: "cause_effect", edges: [{ from: "Water", to: "Oxygen", label: "cause_effect", why: "" }, { from: "Sunlight", to: "Water", label: "", why: "" }] })!;
    expect(d.edges.map((e) => e.label)).toEqual(["produces", "leads to"]);
  });
  it("rejects a template that has nothing to show, so the instant drawing stays", () => {
    expect(finishDiagram(map, { ...base, kind: "graph", curves: [] })).toBeNull();
    expect(finishDiagram(map, { ...base, kind: "compare", sides: { left: "", right: "" } })).toBeNull();
  });
  it("redraws when the topic's ideas change", () => {
    const saved: Diagram = { ...base, kind: "process", caption: "AI drawing" };
    const fresh = { ...map, lesson: { createdAt: "", diagram: saved, diagramFor: diagramStamp(map) } };
    expect(topicDiagram(fresh).caption).toBe("AI drawing");
    const edited = { ...fresh, concepts: [...map.concepts, { id: "new", label: "Cellulose", x: 0, y: 0 }] };
    expect(topicDiagram(edited).caption).not.toBe("AI drawing");
  });
});

describe("demo flashcards", () => {
  it("turns 'Term: definition' lines into cards and skips ones the student has", async () => {
    const out = await runMock("flashcards", { notes: "Osmosis: water moving across a membrane.\nDiffusion: particles spreading from high to low concentration.", title: "Cells", count: 12, avoid: ["What is Osmosis?"] });
    expect(out.flashcards).toEqual([{ front: "What is diffusion?", back: "Particles spreading from high to low concentration." }]);
  });
});

describe("small-model reply clean-up", () => {
  it("drops chat-bot sign-offs but never the whole reply", async () => {
    const { dropFiller } = await import("@/lib/ai/json");
    // Qwen 3 Tiny's Talk reply, run through the app on a CPU.
    expect(dropFiller("Evaporation and condensation lead to precipitation. If you have any questions about these concepts, feel free to ask!")).toBe("Evaporation and condensation lead to precipitation.");
    expect(dropFiller("I hope this helps!")).toBe("I hope this helps.");
    expect(dropFiller("Plants need light. Feel free to ask more.")).toBe("Plants need light.");
  });
  it("throws away cards whose question names nothing", async () => {
    const { usableCard } = await import("@/lib/ai/json");
    expect(usableCard({ front: "What was a key term mentioned in the notes?", back: "Militarism." })).toBe(false);
    expect(usableCard({ front: "What is a key term mentioned in the notes?", back: "Imperialism." })).toBe(false);
    expect(usableCard({ front: "What was a key term used in the note?", back: "Militarism." })).toBe(false);
    expect(usableCard({ front: "What was a key term in the note?", back: "Nationalism." })).toBe(false);
    expect(usableCard({ front: "Which key idea links supply and demand?", back: "Price." })).toBe(true);
    // Ollama qwen3:0.6b on the World War I notes:
    expect(usableCard({ front: "What was a key term in World War I?", back: "Imperialism: …" })).toBe(false);
    expect(usableCard({ front: "What was a term that caused a conflict in World War I?", back: "Nationalism: …" })).toBe(false);
    expect(usableCard({ front: "What is a cell wall made of?", back: "Cellulose." })).toBe(true);
    expect(usableCard({ front: "What caused World War I?", back: "Militarism, alliances…" })).toBe(true);
  });
});

describe("finishDiagram on Qwen 3 Tiny's World War I drawing", () => {
  it("draws the idea every arrow points at, and keeps only the verb on each arrow", async () => {
    const { finishDiagram } = await import("@/lib/diagram");
    const concept = (id: string, label: string) => ({ id, label, description: `${label} described`, x: 0, y: 0 });
    const link = (id: string, source: string, target: string) => ({ id, source, target, type: "causes" as const, card: null, history: [], createdAt: "" });
    const map = { id: "m", title: "WWI", concepts: [concept("w", "World War I"), concept("m", "Militarism"), concept("a", "Alliances"), concept("i", "Imperialism"), concept("n", "Nationalism")], links: ["m", "a", "i", "n"].map((x) => link(x, x, "w")) };
    const it = (label: string) => ({ label, detail: `${label} detail`, icon: "", parent: "", side: "both" as const, when: "", value: "", row: 0, col: 0 });
    // What the model returned: four causes, arrows to "World War I" (not drawn), whole sentences as labels.
    const raw = {
      kind: "cause_effect" as const,
      title: "World War I: Causes and Context",
      caption: "c",
      items: ["Militarism", "Alliances", "Imperialism", "Nationalism"].map(it),
      edges: ["Militarism", "Alliances", "Imperialism", "Nationalism"].map((x) => ({ from: x, to: "World War I", label: `${x} causes World War I`, why: "" })),
      sides: { left: "", right: "" }, relation: "", axes: { x: "", y: "" }, trends: [], curves: [],
    };
    const d = finishDiagram(map as never, raw)!;
    expect(d.items.map((i) => i.label)).toContain("World War I");
    expect(d.edges).toHaveLength(4);
    expect(d.edges.every((e) => e.label === "causes")).toBe(true);
  });
});

describe("question quality", () => {
  const link = { source: { label: "Condensation" }, target: { label: "Precipitation" }, type: "leads_to" as const };
  it("rejects the prompt's own words (Qwen 3 Tiny: 'the source … the target')", async () => {
    const { qualityIssues } = await import("@/lib/ai/json");
    expect(qualityIssues("question", { question: "What happens to the source when the target is precipitated?" }, { link })).not.toEqual([]);
    expect(qualityIssues("question", { question: "Why does the weather matter?" }, { link })).not.toEqual([]);
    expect(qualityIssues("question", { question: "How does condensation lead to precipitation?" }, { link })).toEqual([]);
  });
  it("gives up rather than keep a weak question, so the app's own question is used", async () => {
    const { askWithRetries } = await import("@/lib/ai/json");
    await expect(askWithRetries("question", { link }, async () => '{"question":"What happens to the source when the target changes?"}')).rejects.toThrow();
  });
});

describe("flashcard answers", () => {
  it("don't repeat the term the question names (Qwen 3 via Ollama)", async () => {
    const { tidyBack } = await import("@/lib/ai/json");
    expect(tidyBack("What is evaporation?", "Evaporation: the sun heats water in oceans and lakes.")).toBe("The sun heats water in oceans and lakes.");
    expect(tidyBack("What causes condensation?", "Condensation: as water vapor rises it cools.")).toBe("As water vapor rises it cools.");
    // A label that the question doesn't name stays: it's part of the answer.
    expect(tidyBack("Which process forms clouds?", "Condensation: water vapor cools into droplets.")).toBe("Condensation: water vapor cools into droplets.");
  });
});
