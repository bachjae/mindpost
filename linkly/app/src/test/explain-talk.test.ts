import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { TASKS, type TaskOut } from "@/lib/ai/schemas";

const NOTES = `> **In short:** These notes cover evaporation, condensation, runoff and more.

## Water cycle
- **Evaporation**: the sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
- **Condensation**: as water vapor rises it cools and changes into tiny droplets that form clouds.
- **Runoff**: water that flows over the land surface into streams and rivers and returns to the ocean.`;

type Msg = { role: "student" | "lin"; text: string };
const talk = (messages: Msg[]) => runMock("chat", TASKS.chat.in.parse({ notes: NOTES, messages, mode: "explain", realAttempts: 0, allowReveal: false, goal: "" })) as Promise<TaskOut<"chat">>;

describe("Explain mode without AI", () => {
  it("answers a two-idea question from both, without repeating a line", async () => {
    const notes = `${NOTES}\n\nEvaporation: The sun heats water in oceans and lakes and turns it into water vapor that rises into the air.`;
    const r = (await runMock(
      "chat",
      TASKS.chat.in.parse({ notes, messages: [{ role: "student", text: "How does evaporation relate to condensation?" }], mode: "explain", realAttempts: 0, allowReveal: false, goal: "" }),
    )) as TaskOut<"chat">;
    expect(r.message).toMatch(/sun heats/i);
    expect(r.message).toMatch(/tiny droplets/i);
    expect(r.message.match(/sun heats/gi)?.length).toBe(1);
  });
  it("gives the two lines in the order the notes do", async () => {
    const notes =
      "Evaporation: The sun heats water in oceans and lakes and turns it into water vapor that rises into the air.\nCondensation: As water vapor rises it cools and changes into tiny droplets that form clouds.";
    const r = (await runMock(
      "chat",
      TASKS.chat.in.parse({ notes, messages: [{ role: "student", text: "How do evaporation and condensation connect?" }], mode: "explain", realAttempts: 0, allowReveal: false, goal: "" }),
    )) as TaskOut<"chat">;
    expect(r.message.indexOf("sun heats")).toBeLessThan(r.message.indexOf("tiny droplets"));
  });
  it("answers from the line that defines the term, not the overview", async () => {
    const r = await talk([{ role: "student", text: "What is condensation?" }]);
    expect(r.message.startsWith("Condensation") || r.message.includes("tiny droplets")).toBe(true);
    expect(r.message).not.toMatch(/These notes cover/);
  });

  it("explains the topic simply from the lines that connect its ideas", async () => {
    const notes = `${NOTES}\n- **Transpiration**: plants absorb water through their roots and release vapor from their leaves.\n\n## How it connects\n- Evaporation leads to condensation, condensation leads to precipitation, and precipitation leads to runoff.`;
    const r = (await runMock("chat", TASKS.chat.in.parse({ notes, messages: [{ role: "student", text: "Explain Water cycle simply" }], mode: "explain", realAttempts: 0, allowReveal: false, goal: "" }))) as TaskOut<"chat">;
    expect(r.message.startsWith("Evaporation leads to condensation")).toBe(true);
  });

  it("treats a second question as a new question, not as an answer to the first", async () => {
    const first = await talk([{ role: "student", text: "What is evaporation?" }]);
    const r = await talk([
      { role: "student", text: "What is evaporation?" },
      { role: "lin", text: first.message },
      { role: "student", text: "What is runoff?" },
    ]);
    expect(r.message).not.toMatch(/^(That's right|Not quite)/);
    expect(r.message).toMatch(/streams and rivers/);
  });

  it("still marks an explanation against the question asked", async () => {
    const r = await talk([
      { role: "student", text: "What is runoff?" },
      { role: "lin", text: "Runoff: water that flows over the land. Can you say why that is, in your own words?" },
      { role: "student", text: "water flows over land into streams and rivers back to the ocean" },
    ]);
    expect(r.message).toMatch(/^That's right/);
    expect(r.saveable?.label).toBe("Runoff");
  });
});

describe("Picture captions without AI", () => {
  const concepts = [{ label: "Evaporation" }, { label: "Condensation" }, { label: "Runoff" }];
  it("start from a real sentence, not the overview line", async () => {
    const d = (await runMock("diagram", TASKS.diagram.in.parse({ notes: NOTES, title: "Water cycle", concepts, links: [] }))) as TaskOut<"diagram">;
    const s = (await runMock("sketch", TASKS.sketch.in.parse({ notes: NOTES, title: "Water cycle", concepts, links: [] }))) as TaskOut<"sketch">;
    for (const c of [d.caption, s.caption]) {
      expect(c).not.toMatch(/these notes cover|\*\*|^>/i);
      expect(c.split(/\s+/).length).toBeGreaterThanOrEqual(5);
    }
  });
});

describe("Notes pasted as markdown, without AI", () => {
  const SOURCE = [
    "The water cycle is the continuous movement of water on, above and below the surface of the Earth.",
    "",
    "- Evaporation: the sun heats water in oceans and lakes, turning it into vapour that rises.",
    "- Condensation: water vapour cools as it rises and forms tiny droplets in clouds.",
    "- Precipitation: when droplets grow heavy they fall back to the ground as rain or snow.",
    "",
    "**In short:** the sun drives water from the surface to the sky and back again in a loop.",
  ].join("\n");
  it("keeps labels out of terms and names a list after all it defines", async () => {
    const n = (await runMock("notes", TASKS.notes.in.parse({ source: SOURCE, kind: "notes", title: "Water cycle" }))) as TaskOut<"notes">;
    expect(n.guide).not.toMatch(/:\*\* the sun|\*\*In short\*\*:/);
    expect(n.guide).toContain("## Evaporation, condensation and more");
    expect(n.guide).toContain("These notes cover the water cycle, evaporation, condensation and precipitation.");
    expect(n.guide).toContain("## In short\n- The sun drives water");
    expect(n.guide).not.toMatch(/- \*\*In short\*\*:/);
    const f = (await runMock("flashcards", TASKS.flashcards.in.parse({ notes: n.guide, title: "Water cycle" }))) as TaskOut<"flashcards">;
    const fronts = f.flashcards.map((c) => c.front);
    expect(fronts).toContain("What is evaporation?");
    expect(fronts.some((q) => /in short/i.test(q))).toBe(false);
  });
});

describe("in short line", () => {
  it("names the notes' own headings when there are more of them than defined terms", async () => {
    const source = [
      "Cell biology",
      "",
      "The nucleus",
      "The nucleus stores DNA.",
      "",
      "Chloroplasts",
      "Chloroplasts carry out photosynthesis.",
      "",
      "Lysosomes",
      "Lysosomes break down waste.",
      "",
      "Osmosis",
      "Osmosis is the diffusion of water across a membrane.",
      "",
      "Ribosomes",
      "Ribosomes make proteins.",
    ].join("\n");
    const n = (await runMock("notes", TASKS.notes.in.parse({ source, kind: "notes", title: "Cell biology" }))) as TaskOut<"notes">;
    expect(n.guide).toContain("These notes cover the nucleus, chloroplasts, lysosomes, osmosis and ribosomes.");
  });
});
