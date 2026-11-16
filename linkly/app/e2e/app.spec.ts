// The whole product in guest mode with the demo AI: diagrams, the three ways to study, talk, notes.
import { test, expect } from "./fixtures";
import { createNotebookFromText, passAgeGate, readNotebooks, flushStore, GOOD_ANSWER } from "./helpers";

test("landing page is a quiet greyscale page with one way in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Study from your own notes." })).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();
  // An e-ink page: no saturated colour anywhere.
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

test("a new user starts with their own notes: no example sets", async ({ page }) => {
  await passAgeGate(page, undefined, { sample: false });
  await expect(page.getByRole("heading", { name: /New\s*notebook/ })).toBeVisible();
  await expect(page.getByText(/Try a sample/)).toHaveCount(0);
  await page.getByRole("tab", { name: "Just a topic" }).click();
  await expect(page.getByRole("button", { name: "Supply and demand" })).toHaveCount(0);
  expect(await readNotebooks(page)).toEqual([]);
  await page.goto("/home");
  await expect(page.getByRole("link", { name: "Add notes" })).toBeVisible();
});

test("a notebook is drawn as a diagram", async ({ page }) => {
  await passAgeGate(page);
  const fig = page.getByRole("figure").first();
  await expect(fig).toBeVisible();
  await expect(fig.locator("[data-node]").first()).toBeVisible();
  for (const tab of ["Diagrams", "Study", "Talk", "Notes"]) await expect(page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: tab })).toBeVisible();
  await page.goto("/home");
  await expect(page.getByText(/\d+ cards? to review/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
});

test("pasted notes become pictures: tap a part, switch to the diagram, redraw it", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water cycle");
  const fig = page.getByRole("figure").first();
  // Water-cycle notes get the water-cycle illustration, labelled with the student's own words.
  await expect(fig).toHaveAttribute("data-view", "picture");
  const part = fig.locator('[data-node="Evaporation"]');
  await expect(part).toBeVisible();
  await part.click();
  await expect(part).toHaveAttribute("aria-pressed", "true");
  await expect(fig.locator("[data-detail]")).toContainText("Evaporation");
  // The same ideas as a template diagram: every idea is a tile with a drawing.
  await fig.getByRole("tab", { name: "Diagram" }).click();
  await expect(fig).toHaveAttribute("data-view", "diagram");
  await expect(fig.locator("button[data-tile] svg").first()).toBeVisible();
  // Ask for a different picture of the same topic.
  await page.getByRole("combobox", { name: /^Draw / }).first().selectOption("hierarchy");
  await expect(page.getByRole("figure", { name: /Parts and types diagram/ })).toBeVisible();
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.id === id);
  expect(nb.maps[0].lesson.diagram.kind).toBe("hierarchy");
});

test("a picture can be played step by step and used to test yourself", async ({ page }) => {
  await passAgeGate(page);
  const fig = page.getByRole("figure").first();
  await expect(fig).toHaveAttribute("data-view", "picture");
  // Play walks through the parts one at a time.
  await fig.getByRole("button", { name: "Play" }).click();
  await expect(fig.locator("[data-detail]")).toContainText("1/");
  await fig.getByRole("button", { name: "Next" }).click();
  await expect(fig.locator("[data-detail]")).toContainText("2/");
  // Test me hides every name and asks for them one by one.
  await fig.getByRole("button", { name: "Test me" }).click();
  await expect(fig.locator("[data-node]")).toHaveCount(0);
  const target = fig.locator("[data-quiz-target]");
  const total = await fig.locator("[data-pin]").count();
  expect(total).toBeGreaterThan(3);
  // A wrong tap is counted; the right one reveals the name.
  const first = (await target.getAttribute("data-quiz-target"))!;
  const order = await page.evaluate(() => [...document.querySelectorAll("figure [data-pin]")].map((el) => el.getAttribute("data-pin")));
  expect(order.length).toBe(total);
  for (let guard = 0; guard < total * total + 5; guard++) {
    if (await fig.getByText(/\d+ of \d+ first try/).isVisible()) break;
    const want = await target.getAttribute("data-quiz-target");
    // Try each unnamed pin until the prompt moves on.
    for (const pin of await fig.locator('[data-pin][aria-label^="Unnamed"]').all()) {
      await pin.click();
      if ((await fig.getByText(/\d+ of \d+ first try/).isVisible()) || (await target.getAttribute("data-quiz-target")) !== want) break;
      await page.waitForTimeout(750);
    }
  }
  await expect(fig.getByText(/\d+ of \d+ first try/)).toBeVisible();
  await expect(fig.locator(`[data-node="${first}"]`)).toBeVisible();
  await fig.getByRole("button", { name: "Stop test" }).click();
  await expect(fig.locator("[data-node]").first()).toBeVisible();
});

test("a topic with no ready-made picture can be drawn by the AI", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Title").fill("Inflation");
  await page.getByLabel("Your notes").fill(`Inflation
Money supply: the total amount of money in the economy, controlled by the central bank.
Demand: when people have more money they want to buy more goods.
Prices: when demand grows faster than production, prices rise.
Interest rates: the central bank raises interest rates to slow borrowing.
Savings: higher interest rates make saving more attractive than spending.`);
  await page.getByRole("button", { name: "Build my notebook" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const fig = page.getByRole("figure").first();
  await expect(fig).toHaveAttribute("data-view", "diagram");
  await fig.getByRole("tab", { name: "Picture" }).click();
  await fig.getByRole("button", { name: "Draw it for me" }).click();
  await expect(fig.getByRole("group", { name: /^Picture: / })).toBeVisible();
  await expect(fig.locator("[data-node]").first()).toBeVisible();
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.title === "Inflation");
  expect(nb.maps[0].lesson.sketch.shapes.length).toBeGreaterThan(1);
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
  await expect(page.getByText(/\d+ of \d+ right/)).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Ask anything" })).toBeVisible();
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

test("feed: tap to flip, swipe right to grade, and the review is saved", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/feed");
  await expect(page.getByText("0 today")).toBeVisible();
  await page.getByRole("button", { name: "Show the answer" }).first().click();
  const card = page.getByRole("button", { name: "Answer shown" }).first();
  const box = (await card.boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, y, { steps: 4 });
  await page.mouse.move(box.x + box.width / 2 + 200, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByText("1 today")).toBeVisible();
  // The next card is a keyboard away too: ← / → answer, ↓ moves on.
  await page.keyboard.press("ArrowDown");
  await flushStore(page);
  const nb = (await readNotebooks(page)).find((n) => n.id === "demo-photosynthesis");
  expect(nb.maps[0].links.filter((l: any) => l.card).length).toBeGreaterThanOrEqual(1);
});
