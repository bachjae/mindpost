// The free on-device AI (Gemma / Qwen): turned on in Settings, then used by Talk without the server.
// The graphics chip and the model worker are stand-ins here (no GPU in CI); the app code is real.
import { test, expect } from "./fixtures";
import { passAgeGate } from "./helpers";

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

  await page.goto("/settings");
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
  await page.getByRole("switch", { name: /Guide me/ }).click();
  await expect(page.getByTestId("ai-mode-note")).toHaveCount(0); // a real model is on: no "basic answers" note
  const box = page.getByPlaceholder("Ask about your notes");
  await box.fill("How does a plant make glucose?");
  await box.press("Enter");
  await expect(page.getByText("Where in the plant is that light energy turned into sugar?").first()).toBeVisible();
  await box.fill("light energy from the sun");
  await box.press("Enter");
  await expect(page.getByText(/Yes, "light energy from the sun" is part of it\./)).toBeVisible();
  expect(serverAi).toEqual([]);

  // Removing it goes back to the server AI.
  await page.goto("/settings");
  await page.locator("#local-ai").getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("#local-ai").getByRole("button", { name: "Download and turn on" })).toBeVisible();
});

test("without a real AI, Talk says answers are basic and points to the free AI", async ({ page }) => {
  await passAgeGate(page);
  const id = page.url().split("/nb/")[1];
  await page.goto(`/nb/${id}/ask`);
  const note = page.getByTestId("ai-mode-note");
  await expect(note).toBeVisible();
  await expect(note.getByRole("link", { name: "Turn on the free AI" })).toHaveAttribute("href", "/settings#local-ai");
});
