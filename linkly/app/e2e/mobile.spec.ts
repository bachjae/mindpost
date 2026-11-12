import { test, expect } from "./fixtures";
import { passAgeGate } from "./helpers";

test("phone: pages fit the screen and the diagram stays readable", async ({ page }) => {
  await passAgeGate(page);
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  await expect(page.getByRole("figure").first().locator("[data-node]").first()).toBeVisible();
  expect(await fits()).toBe(true);
  for (const path of ["/home", "/new", "/settings"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await fits(), path).toBe(true);
  }
  await page.goto("/session");
  await expect(page.getByRole("article")).toBeVisible();
  expect(await fits()).toBe(true);
});
