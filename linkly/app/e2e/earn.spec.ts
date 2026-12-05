// Earned scroll time: the apps stay locked until today's reviews are done, and study sets buy minutes.
import { test, expect } from "./fixtures";
import { passAgeGate, readKv } from "./helpers";

test("earned scroll time: lock, rules, emergency pass and the bank", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/settings#scroll-guard");
  const guard = page.getByRole("region", { name: "Scroll guard" });
  await guard.getByRole("button", { name: "TikTok" }).click();

  const earn = page.getByRole("region", { name: "Earn your scroll time" });
  await expect(earn.getByRole("heading", { name: "What a set earns" })).toBeVisible();
  // The rules are on the page before it's switched on: 8, 5, 3 and minus 2 minutes at the default 5.
  await expect(earn.getByRole("row", { name: /90% or more/ })).toContainText("+8 min");
  await expect(earn.getByRole("row", { name: /Under 50%/ })).toContainText("−2 min");
  await earn.getByRole("switch", { name: "Lock my apps until I study" }).click();
  await expect(earn.getByTestId("earn-today")).toContainText("0 of 10");

  // Fewer answers to unlock, and a bigger solid set.
  await earn.getByRole("radio", { name: "5", exact: true }).click();
  await earn.getByRole("radio", { name: "10 min" }).click();
  await expect(earn.getByRole("row", { name: /90% or more/ })).toContainText("+16 min");
  await expect
    .poll(async () => ((await readKv(page, "profile")) as { earn?: { on: boolean; dailyReviews: number; perSet: number } })?.earn)
    .toMatchObject({ on: true, dailyReviews: 5, perSet: 10 });

  // The phone automation (or the Android app) opens the nudge page: locked, with today's progress.
  await page.goto("/nudge?app=tiktok");
  await expect(page.getByRole("heading", { name: "5 more answers to unlock" })).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Answers today" })).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("button", { name: /Use today's 5-minute pass/ }).click();
  await expect(page.getByRole("heading", { name: "5 min on the clock" })).toBeVisible();
  await expect.poll(async () => ((await readKv(page, "profile")) as { earnDay?: { passUsed?: boolean } })?.earnDay?.passUsed).toBe(true);

  // The pass is once a day.
  await page.goto("/nudge?app=tiktok");
  await expect(page.getByRole("button", { name: /Use today's 5-minute pass/ })).toHaveCount(0);
});
