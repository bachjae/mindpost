import { test, expect } from "./fixtures";
import { passAgeGate } from "./helpers";

/** Visible words that sit past either edge of the screen, or inside a box that scrolls sideways. */
const offscreen = (page: import("@playwright/test").Page) =>
  page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const bad: string[] = [];
    if (document.documentElement.scrollWidth > W + 1) bad.push(`page is ${document.documentElement.scrollWidth}px wide`);
    for (const el of document.querySelectorAll<HTMLElement>("main *, nav *")) {
      if (el.closest(".sr-only, [aria-hidden='true'], svg")) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (!hasText) continue;
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > W + 0.5 || r.left < -0.5)) bad.push(`"${el.textContent!.trim().slice(0, 40)}" runs off screen`);
    }
    return bad;
  });

test("phone: pages fit the screen and no words run off the edge", async ({ page }) => {
  await passAgeGate(page);
  expect(await offscreen(page), "notebook").toEqual([]);
  await page.goto("/nb/demo-photosynthesis/diagrams");
  await expect(page.getByRole("figure").first().locator("[data-node]").first()).toBeVisible();
  expect(await offscreen(page), "diagrams").toEqual([]);
  for (const path of ["/home", "/study", "/feed", "/new", "/settings", "/play", "/nb/demo-photosynthesis/study", "/nb/demo-photosynthesis/ask"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await offscreen(page), path).toEqual([]);
  }
  await page.goto("/session");
  await expect(page.getByRole("article")).toBeVisible();
  expect(await offscreen(page), "session").toEqual([]);
});
