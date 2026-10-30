import { test, expect } from "./fixtures";
import { passAgeGate, sendAnswer } from "./helpers";

test("adult completes onboarding: demo map, connect, tutor, done, home", async ({ page }) => {
  await passAgeGate(page);
  await expect(page.locator(".react-flow__node")).toHaveCount(7);
  for (const l of ["Sunlight", "Chlorophyll", "Water", "Oxygen", "Carbon dioxide", "Glucose", "Stomata"]) {
    await expect(page.locator(".react-flow__node").filter({ hasText: l }).first()).toBeVisible();
  }

  // Connect mode: click Sunlight then Glucose.
  await page.getByRole("button", { name: "Connect", exact: true }).click();
  await page.locator(".react-flow__node").filter({ hasText: "Sunlight" }).click();
  await page.locator(".react-flow__node").filter({ hasText: "Glucose" }).click();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByLabel("From concept")).toHaveText(/Sunlight/);
  await expect(dlg.getByLabel("To concept")).toHaveText(/Glucose/);
  await dlg.getByRole("button", { name: "leads to", exact: true }).click();
  await dlg.getByRole("button", { name: "Connect & quiz me" }).click();

  const panel = page.getByRole("complementary", { name: "Lin tutor" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Lin is asking about")).toBeVisible();

  // Low-effort answer: nudged, not counted as an attempt (no hint, no reveal).
  await sendAnswer(page, "idk");
  await expect(panel.getByText("Give it a real try")).toBeVisible();
  await expect(panel.getByText("Hint")).toHaveCount(0);

  // Good answer using words from the demo notes.
  await sendAnswer(page, "Sunlight gives the plant light energy, and chlorophyll captures it so the plant can turn carbon dioxide into glucose, a sugar.");
  await expect(panel.getByText("That's the key reason")).toBeVisible();
  await panel.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "That's the Linkly way!" })).toBeVisible();
  await page.getByRole("link", { name: "Look around first" }).click();
  await page.waitForURL("**/home");
  await expect(page.getByRole("heading", { name: "Photosynthesis (sample)" })).toBeVisible();
  await expect(page.getByLabel("1 day streak")).toBeVisible();
  await expect(page.getByText("1 day", { exact: true })).toBeVisible();
});

test("under-18 is blocked and stays blocked after reload", async ({ page }) => {
  await page.goto("/onboarding");
  const year = new Date().getFullYear() - 12;
  await page.getByLabel("Birth month").selectOption("1");
  await page.getByLabel("Birth year").selectOption(String(year));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Linkly is for adults during our beta" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("linkly:age-blocked"))).toBe("1");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Linkly is for adults during our beta" })).toBeVisible();
  await expect(page.getByLabel("Birth year")).toHaveCount(0);

  // The app itself is still gated.
  await page.goto("/home");
  await page.waitForURL("**/onboarding");
  await expect(page.getByRole("heading", { name: "Linkly is for adults during our beta" })).toBeVisible();
});
