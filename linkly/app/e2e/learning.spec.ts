// How the tutor teaches: drilling, saying it another way, the card that ends a talk, weak spots, the exam plan, reading level.
import { test, expect } from "./fixtures";
import { createNotebookFromText, passAgeGate, readKv, readNotebooks, waitForNotebookSaved, writeNotebooks } from "./helpers";

type Nb = { id: string; flashcards?: { front: string }[]; recaps?: { kept?: boolean; cards: unknown[] }[]; examDate?: string };
const notebook = async (page: Parameters<typeof readNotebooks>[0], id: string) => ((await readNotebooks(page)) as Nb[]).find((n) => n.id === id);

test("drill, say it another way, then keep what came of it", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/ask`);
  await expect(page.getByRole("heading", { name: "Ask anything" })).toBeVisible();
  await page.getByRole("radio", { name: "Drill me" }).click();
  await expect(page.getByRole("heading", { name: "Test what you know" })).toBeVisible();

  const asked: { mode: string; rephrase: string; level: string; messages: unknown[] }[] = [];
  page.on("request", (r) => r.url().includes("/api/ai/chat") && asked.push(r.postDataJSON()));
  await page.getByRole("button", { name: "Start anywhere" }).click();
  const log = page.getByRole("log");
  await expect(log.getByText(/What fills the gap, and why/)).toBeVisible();
  expect(asked[0].mode).toBe("drill");

  // Another way of saying it: the student's request and a new reply, in the same mode.
  await page.getByRole("button", { name: "Say it another way" }).click();
  await page.getByRole("list", { name: "Ways to say it" }).getByRole("button", { name: "Simpler" }).click();
  await expect(log.getByText(/^In plainer words/)).toBeVisible();
  expect(asked[1]).toMatchObject({ mode: "drill", rephrase: "simpler" });
  await expect.poll(async () => (await readKv(page, "profile"))?.asked).toEqual({ simpler: 1 });

  const box = page.getByPlaceholder("Answer, or name a topic");
  await box.fill("water vapor, because the sun heats the oceans and it rises into the air");
  await box.press("Enter");
  await expect(log.locator('[data-role="lin"]')).toHaveCount(3);

  // Wrap up: a card that stays in the notebook, with cards to keep.
  await page.getByRole("button", { name: "Wrap up" }).click();
  const card = page.getByRole("article", { name: "What to keep" });
  await expect(card).toBeVisible();
  const before = (await notebook(page, id))?.flashcards?.length ?? 0;
  await card.getByRole("button", { name: /^Keep (this|these)/ }).click();
  await expect(card.getByText("In your flashcards")).toBeVisible();
  await expect.poll(async () => (await notebook(page, id))?.flashcards?.length ?? 0).toBeGreaterThan(before);
  await expect.poll(async () => (await notebook(page, id))?.recaps?.[0]?.kept).toBe(true);

  // It is on the Practice tab too, and the next conversation starts from it.
  await page.goto(`/nb/${id}/study`);
  await page.getByText("Takeaways", { exact: true }).click();
  await expect(page.getByRole("article", { name: "From a talk" })).toBeVisible();
  await expect(page.getByText("In your flashcards")).toBeVisible();
});

test("challenge me asks for the claim first", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/ask?mode=challenge`);
  await expect(page.getByRole("heading", { name: "Defend it" })).toBeVisible();
  const box = page.getByPlaceholder("State your claim or plan");
  await box.fill("Rain always falls near where the water evaporated from the ground");
  await box.press("Enter");
  await expect(page.getByRole("log").locator('[data-role="lin"]').first()).toContainText("?");
});

test("weak spots are marked idea by idea, and drilling starts from them", async ({ page }) => {
  await passAgeGate(page);
  const id = page.url().split("/nb/")[1];
  await waitForNotebookSaved(page, id);
  const past = new Date(Date.now() - 3_600_000).toISOString();
  const slip = { due: past, stability: 0.2, difficulty: 7, elapsed_days: 0, scheduled_days: 0, learning_steps: 0, reps: 1, lapses: 0, state: 1, last_review: past };
  await writeNotebooks(page, `(nbs) => nbs.map((n) => n.id === ${JSON.stringify(id)} ? { ...n, flashcards: [{ id: "x", front: "What does chlorophyll do?", back: "It absorbs light.", createdAt: ${JSON.stringify(past)}, card: ${JSON.stringify(slip)} }] } : n)` as never);
  await page.goto(`/nb/${id}/study`);
  const row = page.locator("details#weak");
  await expect(row.locator("summary")).toContainText("1 to relearn");
  await row.locator("summary").click();
  await expect(row.getByRole("listitem").filter({ hasText: "Chlorophyll" })).toContainText("To relearn");
  await row.getByRole("link", { name: "Drill the shakiest" }).click();
  await expect(page.getByText("Drill me on Chlorophyll")).toBeVisible();
  await expect(page.getByRole("log").getByText(/What fills the gap/)).toBeVisible();
});

test("an exam date gives a plan for each day", async ({ page }) => {
  await passAgeGate(page);
  const id = page.url().split("/nb/")[1];
  await page.goto(`/nb/${id}/study#plan`);
  const d = new Date();
  d.setDate(d.getDate() + 7);
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await page.getByLabel("Exam date").fill(key);
  const plan = page.getByRole("list", { name: "Plan to the exam" });
  await expect(plan).toContainText("Today");
  await page.getByRole("button", { name: "Show all 8 days" }).click();
  await expect(plan).toContainText("Practice exam");
  await expect(plan).toContainText("Exam day");
});

test("the reading level goes with what is asked of the AI", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto("/settings#ai");
  await page.getByRole("radiogroup", { name: "Reading level" }).getByRole("radio", { name: "Simple" }).click();
  await page.getByRole("radiogroup", { name: "Explanations lean on" }).getByRole("radio", { name: "Compare" }).click();
  await expect.poll(async () => (await readKv(page, "profile"))?.style).toBe("compare");
  const sent: { level: string; style: string }[] = [];
  page.on("request", (r) => r.url().includes("/api/ai/chat") && sent.push(r.postDataJSON()));
  await page.goto(`/nb/${id}/ask`);
  const box = page.getByPlaceholder("Ask Memo about your notes");
  await box.fill("What is condensation?");
  await box.press("Enter");
  await expect(page.getByRole("log").locator('[data-role="lin"]').first()).toBeVisible();
  expect(sent[0]).toMatchObject({ level: "simple", style: "compare" });
});
