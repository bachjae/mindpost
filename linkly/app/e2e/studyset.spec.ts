// Study sets from a topic (no notes) and the scroll guard.
import { test, expect } from "./fixtures";
import { passAgeGate, readKv, readNotebooks } from "./helpers";

test("a topic with no notes becomes diagrams plus flashcards you swipe in the feed", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new?tab=topic");
  await expect(page.getByRole("tab", { name: "Just a topic" })).toHaveAttribute("aria-selected", "true");
  const make = page.getByRole("button", { name: "Make my study set" });
  await expect(make).toBeDisabled();
  await page.getByLabel("What do you want to learn?").fill("How do vaccines work?");
  await page.getByRole("button", { name: "Deep dive" }).click();
  await make.click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await expect(page.getByRole("figure").first()).toBeVisible();

  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Study" }).click();
  const section = page.locator("section", { has: page.getByRole("heading", { name: "Flashcards" }) });
  await expect(section).toContainText("6 cards");
  await section.getByRole("link", { name: /Swipe/ }).click();
  await expect(page).toHaveURL(new RegExp(`/feed\\?nb=${id}$`));

  // New connections and new flashcards take turns; find the first flashcard and swipe it.
  const article = page.getByRole("article").filter({ has: page.getByTestId("flashcard") }).first();
  await article.scrollIntoViewIfNeeded();
  const card = article.getByTestId("flashcard");
  await expect(card).toContainText("How do vaccines work?");
  await card.click();
  await expect(card).toContainText("Answer");
  await article.getByRole("button", { name: "Knew it" }).click();

  await expect
    .poll(async () => {
      const nbs = (await readNotebooks(page)) as { id: string; flashcards?: { card: unknown }[] }[];
      return nbs.find((n) => n.id === id)?.flashcards?.filter((c) => c.card).length;
    })
    .toBe(1);
});

test("scroll guard: pick apps, see setup steps and the nudge page", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/settings");
  const guard = page.locator("#scroll-guard");
  await expect(guard.getByRole("heading", { name: "Scroll guard" })).toBeVisible();
  await guard.getByRole("button", { name: "TikTok" }).click();
  await guard.getByRole("button", { name: "YouTube" }).click();
  await guard.getByLabel("Add another app").fill("Duolingo");
  await guard.getByRole("button", { name: "Add app" }).click();
  await expect(guard.getByRole("button", { name: "TikTok" })).toHaveAttribute("aria-pressed", "true");
  await expect(guard.getByRole("button", { name: "Remove Duolingo" })).toBeVisible();
  // No VAPID keys in tests: the server says reminders aren't switched on.
  await expect(guard.getByText("Reminders aren't switched on for this Linkly server yet.")).toBeVisible();
  await guard.getByRole("button", { name: "Add time" }).click();
  await expect(guard.getByLabel("Reminder time 3")).toBeVisible();

  await guard.getByRole("button", { name: "iPhone" }).click();
  await expect(guard.getByText("TikTok, YouTube or Duolingo").first()).toBeVisible();
  await expect(guard.getByTestId("nudge-url")).toHaveText(/\/nudge$/);
  await expect
    .poll(async () => ((await readKv(page, "profile")) as { distractingApps?: string[] })?.distractingApps)
    .toEqual(["tiktok", "youtube", "Duolingo"]);

  await page.goto("/nudge?app=tiktok");
  await expect(page.getByText("Before TikTok…")).toBeVisible();
  await expect(page.getByRole("link", { name: /Review \d+/ })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByText("Enjoy the break.")).toBeVisible();
});

test("push cron route needs the secret", async ({ request }) => {
  expect((await request.get("/api/cron/push")).status()).toBe(401);
});
