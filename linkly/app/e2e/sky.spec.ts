import { test, expect } from "./fixtures";
import { conceptLabels, createNotebookFromText, openFirstMap } from "./helpers";

test("sky renders and list view shows concept names", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  await openFirstMap(page);
  const labels = await conceptLabels(page);

  await page.goto("/sky");
  await expect(page.getByRole("heading", { name: "Your sky" })).toBeVisible();
  await expect(page.getByText("Stars lit", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "List view" }).click();
  const table = page.getByRole("table", { name: "Water Cycle" });
  await expect(table).toBeVisible();
  await expect(table.getByRole("columnheader", { name: "Concept" })).toBeVisible();
  for (const l of labels.slice(0, 3)) await expect(table.getByRole("button", { name: l, exact: true })).toBeVisible();
  await expect(table.getByText("Not connected").first()).toBeVisible();
  await page.getByRole("button", { name: "Hide list view" }).click();
  await expect(table).toHaveCount(0);
});
