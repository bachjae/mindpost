import { test, expect } from "./fixtures";
import { createNotebookFromText, passAgeGate, sendAnswer } from "./helpers";

test("landing works on mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Connect them.");
  await page.getByRole("link", { name: "Try it free, no signup" }).first().tap();
  await page.waitForURL("**/onboarding");
});

test("onboarding demo map is usable with taps; tutor is a bottom sheet", async ({ page }) => {
  await passAgeGate(page);
  await expect(page.locator(".react-flow__node")).toHaveCount(7);
  await page.getByRole("button", { name: "Connect", exact: true }).tap();
  await page.locator(".react-flow__node").filter({ hasText: "Sunlight" }).tap();
  await page.locator(".react-flow__node").filter({ hasText: "Glucose" }).tap();
  const dlg = page.getByRole("dialog");
  await expect(dlg.getByLabel("From concept")).toHaveText(/Sunlight/);
  await dlg.getByRole("button", { name: "leads to", exact: true }).tap();
  await dlg.getByRole("button", { name: "Connect & quiz me" }).tap();

  const panel = page.getByRole("complementary", { name: "Lin tutor" });
  await expect(panel).toBeVisible();
  const box = (await panel.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.width).toBeGreaterThanOrEqual(vp.width - 2); // full width
  expect(box.y).toBeGreaterThan(vp.height * 0.15); // anchored to the bottom, not full screen
  expect(Math.round(box.y + box.height)).toBeGreaterThanOrEqual(vp.height - 2);
  await expect(page.locator("#answer-box")).toBeVisible();
  await sendAnswer(page, "Sunlight gives the plant light energy, and chlorophyll captures it so the plant can turn carbon dioxide into glucose, a sugar.");
  await expect(panel.getByText("That's the key reason")).toBeVisible();
});

test("no horizontal scroll on /home", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  for (const path of ["/home", "/sky", "/new"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    await page.waitForTimeout(300);
    const { sw, iw } = await page.evaluate(() => ({ sw: document.scrollingElement!.scrollWidth, iw: window.innerWidth }));
    expect(sw, path).toBeLessThanOrEqual(iw);
  }
});
