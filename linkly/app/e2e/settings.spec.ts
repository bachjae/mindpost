import { test, expect } from "./fixtures";
import { createNotebookFromText } from "./helpers";
import { readFileSync } from "node:fs";

test("export downloads JSON with notebooks; delete all returns to landing", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export everything (JSON)" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^linkly-export-\d{4}-\d{2}-\d{2}\.json$/);
  const data = JSON.parse(readFileSync((await dl.path())!, "utf8"));
  expect(data.notebooks.map((n: { title: string }) => n.title)).toContain("Water Cycle");
  expect(data.profile.ageConfirmed).toBe(true);

  await page.getByRole("button", { name: "Delete all my data" }).click();
  const confirm = page.getByRole("button", { name: "Delete forever" });
  await expect(confirm).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await confirm.click();
  await page.waitForURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Connect them.");

  await page.goto("/home");
  await page.waitForURL("**/onboarding");
  await expect(page.getByLabel("Birth year")).toBeVisible();
});
