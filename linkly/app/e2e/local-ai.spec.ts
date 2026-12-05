// The free AIs: one on the device (Gemma / Qwen) and Google's Gemini with the student's own key. Each is turned on in
// Settings and then used without Linkly's server.
// The graphics chip and the model worker are stand-ins here (no GPU in CI); the app code is real.
import { test, expect } from "./fixtures";
import { passAgeGate, readNotebooks, WATER_NOTES } from "./helpers";

test("free on-device AI: pick Qwen, download, and Guide me runs on the device", async ({ page }) => {
  await page.addInitScript(() => {
    // A WebGPU device with 16-bit support and big buffers.
    Object.defineProperty(navigator, "gpu", { value: { requestAdapter: async () => ({ features: { has: () => true }, limits: { maxBufferSize: 4e9 } }) } });
    const RealWorker = window.Worker;
    const w = window as unknown as { __ai: { loads: string[]; prompts: string[] } };
    w.__ai = { loads: [], prompts: [] };
    class FakeAiWorker {
      onmessage: ((e: MessageEvent) => void) | null = null;
      onerror: ((e: ErrorEvent) => void) | null = null;
      postMessage(req: { type: string; rid?: number; repo?: string; system?: string; user?: string }) {
        const reply = (data: unknown) => setTimeout(() => this.onmessage?.({ data } as MessageEvent), 10);
        if (req.type === "cached") reply({ type: "flag", rid: req.rid, value: false });
        if (req.type === "remove") reply({ type: "flag", rid: req.rid, value: true });
        if (req.type === "load") {
          w.__ai.loads.push(req.repo!);
          reply({ type: "load-progress", loaded: 7e8, total: 1.4e9 });
          setTimeout(() => this.onmessage?.({ data: { type: "load-done" } } as MessageEvent), 60);
        }
        if (req.type === "generate") {
          w.__ai.prompts.push(req.system!);
          const text = req.system!.startsWith("Compare the STUDENT ANSWER")
            ? '{"right": "light energy from the sun", "wrong": "", "missing": "the Calvin cycle", "reached": false}'
            : "Where in the plant is that light energy turned into sugar?";
          reply({ type: "result", rid: req.rid, text });
        }
      }
      terminate() {}
    }
    window.Worker = function (url: string | URL, opts?: WorkerOptions) {
      return String(url).includes("ai-worker") ? (new FakeAiWorker() as unknown as Worker) : new RealWorker(url, opts);
    } as unknown as typeof Worker;
  });

  await passAgeGate(page);
  const id = page.url().split("/nb/")[1];

  await page.goto("/settings#ai");
  const card = page.locator("#local-ai");
  await expect(card.getByRole("heading", { name: "Free AI on this device" })).toBeVisible();
  for (const name of ["Gemma 4 · Standard", "Gemma 4 · Lite", "Qwen 3 · Small"]) await expect(card.getByRole("radio", { name: new RegExp(name) })).toBeVisible();
  await card.getByRole("radio", { name: /Qwen 3 · Small/ }).click();
  await card.getByRole("button", { name: "Download and turn on" }).click();
  await expect(card.getByTestId("local-ai-on")).toContainText("Qwen 3 · Small");
  expect(await page.evaluate(() => (window as unknown as { __ai: { loads: string[] } }).__ai.loads)).toEqual(["onnx-community/Qwen3-1.7B-ONNX"]);
  await expect(page.getByTestId("ai-status")).toContainText("On this device (Qwen 3 · Small)");

  // Talk with Guide me: answered on the device, nothing sent to the server's AI.
  const serverAi: string[] = [];
  page.on("request", (r) => r.url().includes("/api/ai/chat") && serverAi.push(r.url()));
  await page.goto(`/nb/${id}/ask`);
  await page.getByRole("radio", { name: /Guide me/ }).click();
  await expect(page.getByTestId("ai-mode-note")).toHaveCount(0); // a real model is on: no "basic answers" note
  const box = page.getByPlaceholder("Ask Memo about your notes");
  await box.fill("How does a plant make glucose?");
  await box.press("Enter");
  await expect(page.getByText("Where in the plant is that light energy turned into sugar?").first()).toBeVisible();
  await box.fill("light energy from the sun");
  await box.press("Enter");
  await expect(page.getByText(/Yes, "light energy from the sun" is part of it\./)).toBeVisible();
  expect(serverAi).toEqual([]);

  // Removing it goes back to the server AI.
  await page.goto("/settings#ai");
  await page.locator("#local-ai").getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("#local-ai").getByRole("button", { name: "Download and turn on" })).toBeVisible();
});

test("without a real AI, Talk says so and points to both free ones", async ({ page }) => {
  await passAgeGate(page);
  const id = page.url().split("/nb/")[1];
  await page.goto(`/nb/${id}/ask`);
  const note = page.getByTestId("ai-mode-note");
  await expect(note).toBeVisible();
  await expect(note.getByRole("link", { name: "Add a free Gemini key" })).toHaveAttribute("href", "/settings#gemini");
  await expect(note.getByRole("link", { name: "download an AI that runs on this device" })).toHaveAttribute("href", "/settings#local-ai");
});

test("own Gemini key: saved on the device, then notes are written by Gemini straight from the browser", async ({ page }) => {
  // Google's API is a stand-in here; the app code and the Gemini SDK in the browser are real.
  const GUIDE = `Title: The Water Cycle
Subject: Earth science

> **In short:** Water moves between the ocean, the air and the land in a loop driven by the sun.

## Evaporation and condensation
- **Evaporation** is the sun heating water in oceans and lakes into vapor that rises.
- **Condensation** is vapor cooling into the droplets that form clouds.

## Back to the ground
- **Precipitation** is cloud droplets growing heavy and falling as rain, snow, sleet or hail.
- **Runoff** flows over land into rivers and back to the ocean; **infiltration** soaks into the soil as groundwater.

## Key terms
- **Evaporation**: liquid water turning into vapor when heated.
- **Condensation**: vapor cooling into droplets.
- **Precipitation**: water falling from clouds.

## Check yourself
Q: Why does rain fall far from where the water evaporated?
A: Wind carries the clouds across the planet.`;
  const calls: { key: string | null; task: string; toGoogle: boolean }[] = [];
  await page.route("**/generativelanguage.googleapis.com/**", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const body = JSON.parse(req.postData() ?? "{}");
    const system: string = body.systemInstruction?.parts?.map((x: { text?: string }) => x.text).join(" ") ?? "";
    const task = /expert note-taker/.test(system) ? "notes" : /Write flashcards/.test(system) ? "flashcards" : /multiple-choice/.test(system) ? "quiz" : /key concepts/.test(system) ? "extract" : "other";
    calls.push({ key: req.headers()["x-goog-api-key"] ?? new URL(req.url()).searchParams.get("key"), task, toGoogle: true });
    const text =
      task === "notes"
        ? GUIDE
        : task === "flashcards"
          ? JSON.stringify({ flashcards: [{ front: "What drives the water cycle?", back: "Energy from the sun." }, { front: "Where does groundwater go?", back: "It slowly feeds springs, lakes and rivers." }, { front: "What is runoff?", back: "Water flowing over land into rivers." }, { front: "How do plants add vapor to the air?", back: "Transpiration from their leaves." }] })
          : task === "quiz"
            ? JSON.stringify({ questions: [1, 2, 3, 4].map((n) => ({ question: `Which step comes number ${n}?`, options: ["Evaporation", "Condensation", "Precipitation", "Runoff"], answer: n - 1, why: "The order of the cycle." })) })
            : task === "extract"
              ? JSON.stringify({ title: "The Water Cycle", subject: "Earth science", maps: [{ title: "The water cycle", concepts: [{ label: "Evaporation", description: "Water becomes vapor.", sourceQuote: "the sun heats water" }, { label: "Condensation", description: "Vapor becomes droplets.", sourceQuote: "it cools" }], links: [{ from: "Evaporation", to: "Condensation", type: "leads_to" }] }] })
              : JSON.stringify({ summary: "- Water moves in a loop.\nBig idea: the sun drives it." });
    await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text }] }, finishReason: "STOP" }] }) });
  });
  const serverAi: string[] = [];
  page.on("request", (r) => /\/api\/ai\/(notes|flashcards|quiz|extract)/.test(r.url()) && serverAi.push(r.url()));

  await passAgeGate(page, undefined, { sample: false });
  await page.goto("/settings#ai");
  const card = page.locator("#gemini");
  await card.getByLabel("Gemini API key").fill("not a key");
  await card.getByRole("button", { name: "Turn on" }).click();
  await expect(card.getByRole("alert")).toContainText("doesn't look like a Gemini key");
  const KEY = "AIzaSyTESTtestTESTtestTESTtestTEST12345";
  await card.getByLabel("Gemini API key").fill(KEY);
  await card.getByRole("button", { name: "Turn on" }).click();
  await expect(card.getByTestId("gemini-on")).toContainText("2345");
  await expect(page.getByTestId("ai-status")).toContainText("Google Gemini (your key)");
  expect(calls[0]).toMatchObject({ key: KEY, toGoogle: true });

  // Notes, then the cards, quiz and diagrams in the background: all from the browser to Google, none through Linkly's server.
  await page.goto("/new");
  await expect(page.getByTestId("ai-mode-note")).toHaveCount(0);
  await page.getByLabel("Your notes").fill(WATER_NOTES);
  await page.getByRole("button", { name: "Make my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await expect(page.getByRole("heading", { name: "Evaporation and condensation" })).toBeVisible();
  await expect(page.getByLabel("In short")).toContainText("driven by the sun");
  await expect
    .poll(async () => {
      const nb = ((await readNotebooks(page)) as { id: string; subject?: string; flashcards?: unknown[]; quiz?: unknown[]; maps: unknown[]; pending?: string[] }[]).find((n) => n.id === id);
      return nb && !nb.pending?.length ? { subject: nb.subject, cards: nb.flashcards?.length, quiz: nb.quiz?.length, maps: nb.maps.length } : null;
    })
    // 1 check question + 3 key terms from the guide itself, then 4 more cards written from it.
    .toEqual({ subject: "Earth science", cards: 8, quiz: 4, maps: 1 });
  expect(calls.map((c) => c.task)).toEqual(expect.arrayContaining(["notes", "flashcards", "quiz", "extract"]));
  expect(calls.every((c) => c.key === KEY)).toBe(true);
  expect(serverAi).toEqual([]);

  // Removing the key goes back to what was there before.
  await page.goto("/settings#ai");
  await page.locator("#gemini").getByRole("button", { name: "Remove key" }).click();
  await expect(page.locator("#gemini").getByLabel("Gemini API key")).toBeVisible();
});
