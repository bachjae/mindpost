import { test, expect } from "./fixtures";
import { passAgeGate } from "./helpers";

// The two baseline subjects from planning: periodic trends (patterns on a grid) and accounting (balance).
test("chemistry sample: trend grid with switchable trends", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByRole("button", { name: /Periodic trends/ }).click();
  await expect(page.getByLabel("Title")).toHaveValue("Periodic trends");
  await page.getByRole("button", { name: "Build my study set" }).click();
  await page.waitForURL(/\/learn\//);
  const figure = page.getByRole("figure");
  await expect(figure.getByText("Trends", { exact: true })).toBeVisible();
  await figure.getByRole("radio", { name: "Atomic Radius" }).click();
  await expect(figure.getByText(/Atomic Radius\s+decreases across a period and increases down a group/)).toBeVisible();
  await figure.getByRole("radio", { name: "Ionization Energy" }).click();
  await expect(figure.getByText(/Ionization Energy\s+increases across a period and decreases down a group/)).toBeVisible();
});

test("accounting sample: balance diagram for the accounting equation", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByRole("button", { name: /Accounting basics/ }).click();
  await page.getByRole("button", { name: "Build my study set" }).click();
  await page.waitForURL(/\/learn\//);
  const figure = page.getByRole("figure");
  await expect(figure.getByText("Balance", { exact: true })).toBeVisible();
  await expect(figure.getByLabel("equals")).toBeVisible();
  for (const l of ["Assets", "Liabilities", "Equity"]) await expect(figure.locator(`button[data-node="${l}"]`)).toBeVisible();
  await figure.locator('button[data-node="Equity"]').click();
  await expect(figure.locator("[data-detail]")).toContainText(/Equity/);
  await expect(figure.locator("[data-detail]")).toContainText(/the owner's claim/i);
  // Every idea in the balance is drawn, not just named.
  await expect(figure.locator('button[data-node="Assets"] svg')).toBeVisible();
});
