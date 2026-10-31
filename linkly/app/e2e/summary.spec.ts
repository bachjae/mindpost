import { test, expect } from "./fixtures";
import { createNotebookFromText } from "./helpers";

const SUMMARY =
  "The water cycle moves water around the planet. The sun powers evaporation, which lifts water vapor from oceans and lakes into the air. " +
  "Condensation then forms clouds, and precipitation brings rain or snow back down. Runoff carries water over land into rivers, while infiltration " +
  "feeds groundwater. Plants add transpiration. Wind moves clouds so rain can fall far from where water evaporated.";

test("earned summary: write, score and unlock Lin's summary", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water Cycle");
  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Summary" }).click();
  await page.waitForURL(`**/nb/${id}/summary`);
  const submit = page.getByRole("button", { name: "Check my summary" });
  await page.getByRole("textbox", { name: "Your summary" }).fill("Too short.");
  await expect(submit).toBeDisabled();
  await page.getByRole("textbox", { name: "Your summary" }).fill(SUMMARY);
  await expect(page.getByText(/ready/)).toBeVisible();
  await submit.click();

  await expect(page.getByText(/Coverage score: \d+%/)).toBeVisible();
  await expect(page.getByRole("img", { name: /Score \d+ percent/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "You covered" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lin's summary" })).toBeVisible();
  await expect(page.getByRole("list").filter({ hasText: /Big idea:/ })).toBeVisible();

  // The result is kept: leave and come back through the Summary tab.
  await page.getByRole("link", { name: "Back to notebook" }).click();
  await page.waitForURL(`**/nb/${id}`);
  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Summary" }).click();
  await expect(page.getByText(/Coverage score: \d+%/)).toBeVisible();
});
