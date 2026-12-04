import { describe, expect, it } from "vitest";
import { runMock } from "@/lib/ai/mock";
import { TASKS, type TaskOut } from "@/lib/ai/schemas";

const NOTES = `> **In short:** These notes cover evaporation, condensation, runoff and more.

## Water cycle
- **Evaporation**: the sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
- **Condensation**: as water vapor rises it cools and changes into tiny droplets that form clouds.
- **Runoff**: water that flows over the land surface into streams and rivers and returns to the ocean.`;

type Msg = { role: "student" | "lin"; text: string };
const talk = (messages: Msg[]) =>
  runMock("chat", TASKS.chat.in.parse({ notes: NOTES, messages, mode: "explain", realAttempts: 0, allowReveal: false, goal: "" })) as Promise<TaskOut<"chat">>;

describe("Explain mode without AI", () => {
  it("answers from the line that defines the term, not the overview", async () => {
    const r = await talk([{ role: "student", text: "What is condensation?" }]);
    expect(r.message.startsWith("Condensation") || r.message.includes("tiny droplets")).toBe(true);
    expect(r.message).not.toMatch(/These notes cover/);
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
