import { test, expect } from "./fixtures";
import { conceptLabels, createNotebookFromText, openFirstMap } from "./helpers";

test("progress shows every notebook and its ideas, and the old sky link redirects", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  await openFirstMap(page);
  const labels = await conceptLabels(page);

  await page.goto("/sky");
  await page.waitForURL("**/metro");
  await expect(page.getByRole("heading", { name: "Your progress" })).toBeVisible();
  await expect(page.getByText("Ideas learned", { exact: true })).toBeVisible();
  // Stations are buttons that open the concept on its map.
  const station = page.getByRole("button", { name: new RegExp(`^${labels[0]}, `) }).first();
  await expect(station).toBeVisible();
  // A plain progress card per notebook.
  await expect(page.getByRole("heading", { name: "By notebook" })).toBeVisible();
  await expect(page.getByText(/^0 of \d+ ideas learned$/).first()).toBeVisible();

  await page.getByRole("button", { name: "List view" }).click();
  const table = page.getByRole("table", { name: "Water Cycle" });
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Concept" })).toBeVisible();
  for (const l of labels.slice(0, 3)) await expect(table.getByRole("button", { name: l, exact: true })).toBeVisible();
  await expect(table.getByText("Not connected").first()).toBeVisible();
  await page.getByRole("button", { name: "Hide list view" }).click();
  await expect(table).toHaveCount(0);

  await station.click();
  await page.waitForURL(/\/map\/[^?]+\?focus=/);
});
