import { test, expect } from "./fixtures";

test("landing renders and CTA goes to onboarding", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Connect them.");
  await expect(page.getByText("How it works")).toBeVisible();
  await page.getByRole("link", { name: "Try it free, no signup" }).or(page.getByRole("button", { name: "Try it free, no signup" })).first().click();
  await page.waitForURL("**/onboarding");
  await expect(page.getByRole("heading", { name: "Hi, we're Lin and Ky!" })).toBeVisible();
});

test("privacy and terms pages load", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Privacy" }).click();
  await page.waitForURL("**/privacy");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/privacy/i);
  await page.goto("/terms");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/terms/i);
});

test("login shows coming soon when cloud is off", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Accounts are coming soon")).toBeVisible();
});
