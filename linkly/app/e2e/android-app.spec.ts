// The pages bundled into the Android app (static export), served the way the app serves them.
// Run: node scripts/build-mobile.mjs && node scripts/serve-mobile.mjs 3200 &
//      E2E_APP_URL=http://localhost:3200 npx playwright test e2e/android-app.spec.ts
import { devices } from "@playwright/test";
import { test, expect } from "./fixtures";
import { passAgeGate, readNotebooks } from "./helpers";

const APP = process.env.E2E_APP_URL;
test.skip(!APP, "set E2E_APP_URL to the served app pages");
test.use({ ...devices["Pixel 7"], baseURL: APP });

test("the app opens into Linkly, and every notebook page works by its own address", async ({ page }) => {
  // No connection to the website's API: the app falls back to the simple built-in AI.
  await page.route(/linkly-weld-nine\.vercel\.app/, (r) => r.abort());

  await page.goto("/");
  await page.waitForURL(/\/onboarding\/?$/);
  await passAgeGate(page);
  const id = page.url().split("/nb/")[1].replace(/\/$/, "");
  expect(id).not.toBe("_");

  // A full reload of a notebook address (what the scroll guard and a cold start do).
  await page.reload();
  await expect(page.getByRole("heading", { name: "Photosynthesis (sample)", level: 1 })).toBeVisible();
  await page.goto(`/nb/${id}/study/`);
  await expect(page.getByRole("heading", { name: "Flashcards" })).toBeVisible();

  // Moving around inside the app.
  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Diagrams" }).click();
  await expect(page.getByRole("figure").first()).toBeVisible();

  // A study set from a topic, offline.
  await page.goto("/new/");
  await page.getByLabel("Your notes").fill("Supply and demand");
  await expect(page.getByTestId("detected")).toContainText("a topic to learn");
  await page.getByRole("button", { name: "Write my notes" }).click();
  await page.waitForURL(/\/nb\/(?!_)[^/]+\/?$/);
  const setId = page.url().split("/nb/")[1].replace(/\/$/, "");
  // The cards are written in the background once the notes are there.
  await expect.poll(async () => ((await readNotebooks(page)) as { id: string; flashcards?: unknown[] }[]).find((n) => n.id === setId)?.flashcards?.length, { timeout: 20_000 }).toBe(6);

  // What the scroll guard opens.
  await page.goto("/nudge/?app=tiktok");
  await expect(page.getByText("Before TikTok…")).toBeVisible();

  // No account in the app: nothing offers to sign in.
  await page.goto("/home/");
  await expect(page.getByRole("link", { name: /sign in/i })).toHaveCount(0);
});
