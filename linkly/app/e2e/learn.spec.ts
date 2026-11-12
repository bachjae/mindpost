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
  await expect(figure).toContainText("Cycle"); // the demo AI spots "cycle" in the notes
  await expect(page.getByText("Tap any box to see what it means.")).toBeVisible();
  const firstBox = figure.locator("button[data-node]").first();
  const label = (await firstBox.getAttribute("data-node"))!;
  await firstBox.click();
  await expect(figure.getByText(`${label}:`)).toBeVisible();

  // The lesson is saved on the map.
  await expect.poll(async () => (await readNotebooks(page)).find((n: any) => n.id === id)?.maps[0]?.lesson?.diagram?.kind).toBeTruthy();

  // Walkthrough: intro, then one link at a time.
  await page.getByRole("button", { name: /Walk me through the links/ }).click();
  await expect(page.getByText("Intro")).toBeVisible();
  await page.getByRole("button", { name: "Next" }).click();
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
