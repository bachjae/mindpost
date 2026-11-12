// The whole product in guest mode with the demo AI: diagrams, the three ways to study, talk, notes.
import { test, expect } from "./fixtures";
import { createNotebookFromText, passAgeGate, readNotebooks, flushStore, GOOD_ANSWER } from "./helpers";

test("landing page is a quiet page with one way in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Study from your own notes." })).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();
  // Paper and ink: no saturated color anywhere on the page.
  const saturated = await page.evaluate(() => {
    const sat = (c: string) => {
      const m = c.match(/\d+(\.\d+)?/g)?.map(Number) ?? [];
      if (m.length < 3 || (m.length > 3 && m[3] === 0)) return 0;
      return Math.max(m[0], m[1], m[2]) - Math.min(m[0], m[1], m[2]);
    };
    return [...document.querySelectorAll("*")].filter((el) => {
      const s = getComputedStyle(el);
      return sat(s.color) > 24 || sat(s.backgroundColor) > 24 || sat(s.borderTopColor) > 24;
    }).length;
  });
  expect(saturated).toBe(0);
  await page.getByRole("link", { name: "Start with your notes" }).click();
  await page.waitForURL(/onboarding/);
});

test("under-18s are turned away and the choice sticks", async ({ page }) => {
  await page.goto("/onboarding");
  await page.getByLabel("Birth month").selectOption("6");
  await page.getByLabel("Birth year").selectOption(String(new Date().getFullYear() - 12));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("for adults during the beta")).toBeVisible();
  await page.reload();
  await expect(page.getByText("for adults during the beta")).toBeVisible();
});

test("a new user lands on the sample notebook, drawn as a diagram", async ({ page }) => {
  await passAgeGate(page);
  const fig = page.getByRole("figure").first();
  await expect(fig).toBeVisible();
  await expect(fig.locator("[data-node]").first()).toBeVisible();
  for (const tab of ["Diagrams", "Study", "Talk", "Notes"]) await expect(page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: tab })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("to review");
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
});

test("pasted notes become a notebook of diagrams that can be redrawn", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const fig = page.getByRole("figure").first();
  await expect(fig.locator("[data-node]").first()).toBeVisible();
  // Selecting a box explains it.
  const node = fig.locator("[data-node]").first();
  await node.click();
  await expect(node).toHaveAttribute("aria-pressed", "true");
  // Ask for a different picture of the same topic.
  await page.getByRole("combobox", { name: /^Draw / }).first().selectOption("hierarchy");
  await expect(page.getByRole("figure", { name: /Parts and types diagram/ })).toBeVisible();
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  expect(nb.maps[0].lesson.diagram.kind).toBe("hierarchy");
});

test("review: answer from memory, get marked, see the answer, miss comes back", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/session?nb=${id}`);
  const q = page.getByRole("article").getByRole("heading", { level: 2 });
  await expect(q).not.toHaveText("Writing a question");
  const total = Number((await page.getByLabel("Progress", { exact: true }).textContent())!.split("/")[1]);
  expect(total).toBeGreaterThan(0);
  // A real answer.
  await page.getByLabel("Your answer", { exact: true }).fill(GOOD_ANSWER);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.locator('[data-verdict="correct"]')).toBeVisible();
  await expect(page.getByText(/Comes back/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  if (total > 1) {
    // Giving up shows the answer and queues the card again.
    await expect(q).not.toHaveText("Writing a question");
    await page.getByRole("button", { name: "I don't know" }).click();
    await expect(page.locator('[data-verdict="incorrect"]')).toBeVisible();
    await expect(page.getByText("The answer", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByLabel("Progress", { exact: true })).toContainText(`/ ${total + 1}`);
  }
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("right.");
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  expect(nb.maps.flatMap((m: any) => m.links).filter((l: any) => l.card).length).toBeGreaterThanOrEqual(1);
});

test("explain it back lists exactly what was left out", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/study`);
  await page.getByRole("link", { name: /not tried/ }).first().click();
  await page.getByLabel("Your explanation").fill("Evaporation is when the sun heats water and it turns into vapor. Then condensation forms clouds.");
  await page.getByRole("button", { name: "Find my gaps" }).click();
  await expect(page.getByText("You left out")).toBeVisible();
  await expect(page.getByText("You explained")).toBeVisible();
  await expect(page.getByText(/Coverage/)).toBeVisible();
  await page.getByRole("link", { name: "Done" }).click();
  await expect(page.getByText(/% · \d+ gaps/)).toBeVisible();
});

test("practice exam: a paper is written, taken, marked and remembered", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/study`);
  await page.getByRole("button", { name: "5", exact: true }).click();
  await page.getByRole("link", { name: /^Start/ }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  const questions = page.locator("[data-question]");
  await expect(questions).toHaveCount(5);
  for (const g of await page.getByRole("radiogroup").all()) await g.getByRole("radio").first().click();
  for (const t of await page.locator('[data-question="short"] textarea').all()) await t.fill(GOOD_ANSWER);
  await page.getByRole("button", { name: "Hand in" }).first().click();
  await expect(page.getByText(/Finished in/)).toBeVisible();
  await expect(page.getByText("Answer", { exact: true }).first()).toBeVisible();
  await page.getByRole("link", { name: "Done" }).first().click();
  await expect(page.getByText(/\/5 · \d+%/)).toBeVisible();
});

test("talk: questions are answered from the notes and the conversation is kept", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/ask`);
  await page.getByLabel("Your question").fill("What is condensation?");
  await page.keyboard.press("Enter");
  const reply = page.locator('[data-role="lin"]').first();
  await expect(reply).toContainText(/droplets|clouds|cools/i);
  await reply.getByText(/From your notes/).click();
  await expect(reply.locator("li").first()).toBeVisible();
  await flushStore(page);
  await page.reload();
  await expect(page.locator('[data-role="lin"]').first()).toBeVisible();
  await page.getByRole("button", { name: "Clear conversation" }).click();
  await expect(page.getByRole("heading", { name: "Ask anything about these notes." })).toBeVisible();
});

test("notes: adding text draws new topics; key points can be written", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  await page.goto(`/nb/${id}/notes`);
  await expect(page.getByText("Evaporation: the sun heats water")).toBeVisible();
  await page.getByLabel("More notes").fill("Glaciers: large bodies of ice that store fresh water for thousands of years. Sublimation: ice turns directly into water vapor without melting first. Glaciers lose mass through sublimation and melting.");
  await page.getByRole("button", { name: "Add to notebook" }).click();
  await expect(page.getByText(/Sublimation: ice turns directly/)).toBeVisible();
  await page.getByRole("button", { name: "Write key points" }).click();
  await expect(page.getByText(/^Big idea:/)).toBeVisible();
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  expect(nb.sources.length).toBe(2);
  expect(nb.maps.length).toBeGreaterThanOrEqual(2);
});

test("settings: appearance and voice choices are saved", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("radio", { name: "Browser's built-in" }).click();
  await flushStore(page);
  await page.reload();
  await expect(page.getByRole("radio", { name: "Browser's built-in" })).toHaveAttribute("aria-checked", "true");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
