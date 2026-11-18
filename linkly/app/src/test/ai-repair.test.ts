// What small on-device models actually send back, and how the app turns it into diagrams and flashcards.
// The fixtures are real replies from Qwen 3 1.7B (the on-device model) to Linkly's own prompts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { askWithRetries, closeTruncated, conform, extractJson, parseTaskOutput, qualityIssues, schemaFor } from "@/lib/ai/json";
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
    expect(out.flashcards).toEqual([{ front: "What is Diffusion?", back: "particles spreading from high to low concentration." }]);
  });
});
