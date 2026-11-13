import { test, expect } from "./fixtures";
import { board, passAgeGate, readNotebooks, sendAnswer, WATER_NOTES } from "./helpers";

test("new notes open a visual lesson: diagram, walkthrough, then a quiz with picture hints", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Title").fill("Water Cycle");
  await page.getByLabel("Your notes").fill(WATER_NOTES);
  await page.getByRole("button", { name: "Build my study set" }).click();

  // Learn first.
  await page.waitForURL(/\/nb\/[^/]+\/learn\/[^/]+$/);
  const [, id] = page.url().match(/\/nb\/([^/]+)\/learn/)!;
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Learn:");
  const figure = page.getByRole("figure");
  await expect(figure).toBeVisible();
  // Water-cycle notes get the drawn water-cycle illustration, labelled with the student's own words.
  await expect(figure).toHaveAttribute("data-view", "picture");
  await expect(figure.getByRole("group", { name: "The water cycle" })).toBeVisible();
  await expect(page.getByText(/Tap any part to see what it means/)).toBeVisible();
  const firstBox = figure.locator("[data-node]").first();
  const label = (await firstBox.getAttribute("data-node"))!;
  await firstBox.click();
  await expect(figure.locator("[data-detail]")).toContainText(label);
  // Play steps through the parts; Test me hides the names until they are found.
  await figure.getByRole("button", { name: "Play" }).click();
  await expect(figure.locator("[data-detail]")).toContainText(/\d+\/\d+/);
  await figure.getByRole("button", { name: "Pause" }).click();
  await figure.getByRole("button", { name: "Test me" }).click();
  await expect(figure.locator("[data-node]")).toHaveCount(0);
  await expect(figure.locator("[data-quiz-target]")).toBeVisible();
  await figure.getByRole("button", { name: "Stop test" }).click();
  // The same ideas as a diagram where every idea is a tile with a drawing.
  await figure.getByRole("tab", { name: "Diagram" }).click();
  await expect(figure.locator("button[data-node] svg").first()).toBeVisible();
  await figure.getByRole("tab", { name: "Picture" }).click();

  // The lesson is saved on the map.
  await expect.poll(async () => (await readNotebooks(page)).find((n: any) => n.id === id)?.maps[0]?.lesson?.diagram?.kind).toBeTruthy();

  // Walkthrough: intro, then one link at a time.
  await page.getByRole("button", { name: /Walk me through the links/ }).click();
  await expect(page.getByText("Intro")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText(/Link 1 of \d+/)).toBeVisible();
  const total = Number((await page.getByText(/Link 1 of \d+/).textContent())!.match(/of (\d+)/)![1]);
  for (let i = 1; i <= total; i++) await page.keyboard.press("ArrowRight");
  await expect(page.getByText("Done", { exact: true })).toBeVisible();

  // Then the quiz on this map.
  await page.getByRole("link", { name: "Quiz me" }).click();
  await page.waitForURL(/\/session\?nb=/);
  await board(page);
  await expect(page.getByRole("heading", { name: /^Quiz: / })).toBeVisible();
  await expect(page.getByText("Lin thinks these are linked")).toBeVisible();
  // A miss brings a picture of the link as a hint.
  await sendAnswer(page, "bananas are purple fruit");
  await expect(page.getByText("Hint 1 of 2")).toBeVisible();
  await expect(page.getByText("Picture", { exact: true })).toBeVisible();
  await expect(page.getByRole("figure")).toBeVisible();

  // Coming back to the lesson doesn't redraw it.
  await page.goto(page.url().replace(/\/session.*$/, `/nb/${id}`));
  await page.getByRole("link", { name: /Learn this|Watch the lesson/ }).first().click();
  await expect(page.getByRole("figure")).toBeVisible();
  await expect(page.getByText("Lin is drawing the big picture")).toHaveCount(0);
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
  await page.getByRole("button", { name: "Build my study set" }).click();
  await page.waitForURL(/\/nb\/[^/]+\/learn\/[^/]+$/);
  const figure = page.getByRole("figure");
  await expect(figure).toHaveAttribute("data-view", "diagram");
  await figure.getByRole("tab", { name: "Picture" }).click();
  await figure.getByRole("button", { name: "Draw it for me" }).click();
  await expect(figure.getByRole("group", { name: /^Picture: / })).toBeVisible();
  await expect(figure.locator("[data-node]").first()).toBeVisible();
});
