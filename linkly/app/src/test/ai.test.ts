import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { conform, extractJson, parseTaskOutput, schemaFor } from "@/lib/ai/json";
import { contextSize, runOllama } from "@/lib/ai/ollama";
import { aiMode } from "@/lib/ai/run";

describe("extractJson", () => {
  it("reads plain, fenced and chatty JSON", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":2}\n```')).toEqual({ a: 2 });
    expect(extractJson('Sure! Here it is: {"a":{"b":"}"}} hope that helps')).toEqual({ a: { b: "}" } });
  });
  it("throws when there is no JSON", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});

describe("conform", () => {
  it("fills missing fields, trims arrays, fixes enum casing and nulls", () => {
    const fixed = conform(schemaFor("grade"), {
      verdict: "Correct",
      feedback: "Nice",
      sources: ["a", "b", "c", "d", "e"],
      reveal: "null",
    }) as Record<string, unknown>;
    expect(fixed.verdict).toBe("correct");
    expect(fixed.sources).toHaveLength(3);
    expect(fixed.reveal).toBeNull();
    expect(fixed.misconception).toBeNull();
    expect(fixed.excellent).toBe(false);
    expect(fixed.followUp).toBe("");
  });
  it("clamps numbers", () => {
    const out = parseTaskOutput("summaryFeedback", '{"score": 140, "covered": [], "missing": "x", "incorrect": [], "feedback": "ok"}');
    expect(out.score).toBe(100);
    expect(out.missing).toEqual(["x"]);
  });
  it("still rejects output it can't repair", () => {
    expect(() => parseTaskOutput("extract", '{"title":"t","subject":"s","maps":[]}')).toThrow(/schema/);
  });
});

describe("AI provider switch", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    delete process.env.AI_PROVIDER;
    delete process.env.GEMINI_API_KEY;
  });
  afterAll(() => {
    process.env = saved;
  });
  it("picks demo, gemini or ollama", () => {
    expect(aiMode()).toBe("demo");
    process.env.GEMINI_API_KEY = "x";
    expect(aiMode()).toBe("gemini");
    process.env.AI_PROVIDER = "ollama";
    expect(aiMode()).toBe("ollama");
    process.env.AI_PROVIDER = "demo";
    expect(aiMode()).toBe("demo");
  });
});

describe("Ollama provider (fake local server)", () => {
  let server: Server;
  const calls: { model: string; format: unknown; messages: { role: string; content: string }[] }[] = [];
  let replies: string[] = [];
  let status = 200;
  let failNext: { status: number; error: string }[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        calls.push(JSON.parse(body));
        res.setHeader("content-type", "application/json");
        const fail = failNext.shift();
        if (fail) {
          res.statusCode = fail.status;
          return res.end(JSON.stringify({ error: fail.error }));
        }
        res.statusCode = status;
        if (status !== 200) return res.end(JSON.stringify({ error: `model "gemma4:e4b" not found, try pulling it first` }));
        res.end(JSON.stringify({ message: { role: "assistant", content: replies.shift() ?? "{}" }, done: true }));
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    process.env.OLLAMA_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => {
    server.close();
    delete process.env.OLLAMA_URL;
  });
  beforeEach(() => {
    calls.length = 0;
    status = 200;
    failNext = [];
  });

  const question = { link: { source: { label: "Sun" }, target: { label: "Rain" }, type: "causes" as const }, notes: "The sun heats water." };

  it("sends the schema as `format` and uses Gemma 4 by default", async () => {
    replies = ['{"question":"Why does the sun lead to rain?"}'];
    const out = await runOllama("question", question);
    expect(out.question).toBe("Why does the sun lead to rain?");
    expect(calls[0].model).toBe("gemma4:e4b");
    expect(calls[0].format).toMatchObject({ type: "object" });
    expect(calls[0].messages[0].role).toBe("system");
  });

  it("sizes the context window to fit long notes", () => {
    expect(contextSize([{ role: "user", content: "short" }])).toBe(8192);
    expect(contextSize([{ role: "user", content: "x".repeat(60_000) }])).toBe(32_768);
  });

  it("retries once with the error when the JSON is broken", async () => {
    replies = ["not json at all", '{"question":"How?"}'];
    const out = await runOllama("question", question);
    expect(out.question).toBe("How?");
    expect(calls).toHaveLength(2);
    expect(calls[1].messages.at(-1)?.content).toMatch(/invalid/);
  });

  it("retries once when the model is still loading after a restart", async () => {
    const loading = { status: 500, error: "timed out waiting for llama-server to start" };
    failNext = [loading];
    replies = ['{"question":"Why?"}'];
    expect((await runOllama("question", question)).question).toBe("Why?");
    expect(calls).toHaveLength(2);
    // Twice in a row: say so plainly instead of dumping the server log.
    failNext = [loading, loading];
    await expect(runOllama("question", question)).rejects.toThrow(/still loading "gemma4:e4b".*Try again/);
  });

  it("explains how to pull a missing model", async () => {
    status = 404;
    await expect(runOllama("question", question)).rejects.toThrow(/ollama pull gemma4:e4b/);
  });

  it("explains a slow model instead of calling it unreachable", async () => {
    const slow = createServer(() => {
      /* never answers */
    });
    await new Promise<void>((r) => slow.listen(0, "127.0.0.1", r));
    const url = process.env.OLLAMA_URL;
    process.env.OLLAMA_URL = `http://127.0.0.1:${(slow.address() as AddressInfo).port}`;
    process.env.OLLAMA_TIMEOUT_MS = "300";
    await expect(runOllama("question", question)).rejects.toThrow(/took longer than/);
    delete process.env.OLLAMA_TIMEOUT_MS;
    process.env.OLLAMA_URL = url;
    slow.closeAllConnections();
    slow.close();
  });

  it("explains when Ollama isn't running", async () => {
    const url = process.env.OLLAMA_URL;
    process.env.OLLAMA_URL = "http://127.0.0.1:1";
    await expect(runOllama("question", question)).rejects.toThrow(/ollama serve/);
    process.env.OLLAMA_URL = url;
  });
});

describe("demo AI: study tasks", () => {
  const notes = "Evaporation: heat turns water into vapour. Condensation: vapour cools into droplets. Evaporation leads to condensation because warm vapour rises and cools.";
  const concepts = [
    { label: "Evaporation", description: "Heat turns water into vapour." },
    { label: "Condensation", description: "Vapour cools into droplets." },
    { label: "Precipitation", description: "Droplets fall as rain." },
    { label: "Collection", description: "Water gathers in oceans." },
  ];
  it("leaves out a choice question whose description says nothing beyond the name", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const out = await runMock("exam", { notes, title: "Water", topics: [{ title: "Water cycle", concepts: [...concepts, { label: "Clouds", description: "Clouds are carried" }], links: [] }], count: 10, weak: [] });
    expect(out.questions.some((q) => /are carried/.test(q.prompt))).toBe(false);
  });

  it("a written question's model answer gives the reason, so a right answer gets full marks", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const ideas = [
      { label: "Evaporation", description: "The sun heats water in oceans and lakes and turns it into water vapor that rises into the air." },
      { label: "Condensation", description: "As water vapor rises it cools and changes into tiny droplets that form clouds." },
      { label: "Precipitation", description: "When cloud droplets grow heavy they fall as rain, snow, sleet or hail." },
      { label: "Runoff", description: "Water that flows over the land surface into streams and rivers and returns to the ocean." },
    ];
    const chain = "Evaporation leads to condensation, condensation leads to precipitation, and precipitation leads to runoff.";
    const out = await runMock("exam", { notes: `${ideas.map((c) => `${c.label}: ${c.description}`).join("\n")}\n${chain}`, title: "Water", topics: [{ title: "Water cycle", concepts: ideas, links: ["Evaporation leads to Condensation"] }], count: 6, weak: [] });
    const q = out.questions.find((x) => x.type === "short")!;
    expect(q.model).toContain("cools");
    const marks = await runMock("mark", { notes: chain, items: [{ prompt: q.prompt, model: q.model, answer: "Warm water vapor rises and cools, so it condenses into tiny droplets that form clouds." }] });
    expect(marks.results[0].score).toBe(1);
  });

  it("writes an exam with answerable choice questions and marks written answers", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const out = await runMock("exam", { notes, title: "Water", topics: [{ title: "Water cycle", concepts, links: ["Evaporation leads to Condensation"] }], count: 5, weak: [] });
    expect(out.questions.length).toBeGreaterThanOrEqual(4);
    for (const q of out.questions.filter((x) => x.type === "choice")) {
      expect(q.options).toHaveLength(4);
      expect(q.model).toContain(q.options[q.answer]);
      expect(q.prompt).not.toContain(q.options[q.answer]);
    }
    const marks = await runMock("mark", { notes, items: [{ prompt: "How does evaporation lead to condensation?", model: "Warm vapour rises and cools into droplets.", answer: "The warm vapour rises, cools and becomes droplets" }, { prompt: "x", model: "y", answer: "no" }] });
    expect(marks.results.map((r) => r.score)).toEqual([1, 0]);
  });
  it("walks through the links without repeating the link or saying 'your notes' on every step", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const water = "Evaporation: heat turns liquid water into vapour.\nCondensation: vapour cools into droplets that form clouds.\nPrecipitation: heavy droplets fall as rain.\nEvaporation leads to condensation because warm vapour rises and cools.\nCondensation leads to precipitation when the droplets grow heavy.";
    const links = [
      { id: "a", statement: "Evaporation leads to Condensation" },
      { id: "b", statement: "Condensation leads to Precipitation" },
    ];
    const concepts = ["Evaporation", "Condensation", "Precipitation", "Clouds"].map((label) => ({ label }));
    const water2 = `${water}\nClouds are carried by wind.`;
    const out = await runMock("walkthrough", { notes: water2, title: "Water cycle", concepts, links });
    const says = out.steps.map((s) => s.say);
    expect(says).toHaveLength(2);
    for (const say of says) expect(say).not.toMatch(/your notes|notes say|notes put/i);
    expect(says[0]).not.toMatch(/^Evaporation leads to Condensation/);
    expect(new Set(says).size).toBe(2);
    expect(says[1]).not.toMatch(/carried by wind/);
    expect([out.intro, ...says].join(" ").match(/your notes/gi)?.length ?? 0).toBeLessThanOrEqual(1);
  });
  it("finds the gaps in an explanation", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const out = await runMock("explain", { notes, topic: "Water cycle", concepts, links: [], explanation: "Evaporation is when heat turns water into vapour, then condensation makes droplets." });
    expect(out.covered).toEqual(["Evaporation", "Condensation"]);
    expect(out.missing.map((m) => m.idea)).toEqual(["Precipitation", "Collection"]);
    expect(out.followUp).toContain("Precipitation");
  });
  it("counts an idea described without its name, but not one that only shares a word", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const ideas = [
      { label: "Precipitation", description: "When cloud droplets grow heavy they fall as rain, snow, sleet or hail." },
      { label: "Transpiration", description: "Plants absorb water through their roots and release vapor from their leaves." },
    ];
    const out = await runMock("explain", { notes, topic: "Water cycle", concepts: ideas, links: [], explanation: "Water vapor cools into droplets, and when the droplets get heavy they fall as rain or snow." });
    expect(out.covered).toEqual(["Precipitation"]);
    expect(out.missing.map((m) => m.idea)).toEqual(["Transpiration"]);
  });

  it("counts a link explained through what its ideas are, not only by their names", async () => {
    const { runMock } = await import("@/lib/ai/mock");
    const ideas = [
      { label: "Condensation", description: "Water vapour cools and turns back into tiny liquid droplets." },
      { label: "Clouds", description: "" },
      { label: "Runoff", description: "Water that flows over the ground into rivers, lakes and the sea." },
      { label: "Infiltration", description: "Water that soaks down into the soil and becomes groundwater." },
    ];
    const links = ["Condensation produces Clouds", "Runoff leads to Infiltration"];
    const out = await runMock("explain", { notes, topic: "Water cycle", concepts: ideas, links, explanation: "The vapour cools and turns back into tiny liquid droplets, which make clouds. Some water flows over the ground into rivers and some soaks down into the soil." });
    const gaps = out.missing.map((m) => m.idea);
    expect(gaps).not.toContain("Condensation produces Clouds");
    expect(gaps).toContain("Runoff leads to Infiltration");
  });
});
