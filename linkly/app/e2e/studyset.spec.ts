// Study sets from a topic (no notes) and the scroll guard.
import { test, expect } from "./fixtures";
import { passAgeGate, readKv, readNotebooks } from "./helpers";

test("a topic with no notes becomes notes plus flashcards you swipe in practice", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Your notes").fill("How do vaccines work?");
  await expect(page.getByTestId("detected")).toContainText("a topic to learn");
  await page.getByRole("button", { name: "Deep dive" }).click();
  await page.getByRole("button", { name: "Write my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await expect(page.getByRole("heading", { level: 1, name: "How Do Vaccines Work" })).toBeVisible();
  // The cards are written in the background once the notes are there.
  await expect.poll(async () => ((await readNotebooks(page)) as { id: string; flashcards?: unknown[]; pending?: string[] }[]).find((n) => n.id === id)?.flashcards?.length, { timeout: 30_000 }).toBe(6);

  await page.goto(`/feed?nb=${id}`);
  // Quiz questions and flashcards take turns; find the first flashcard and grade it.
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
  await page.goto("/settings#scroll-guard");
  const guard = page.getByRole("region", { name: "Scroll guard" });
  await expect(guard.getByRole("heading", { name: "Scroll guard" })).toBeVisible();
  await guard.getByRole("button", { name: "TikTok" }).click();
  await guard.getByRole("button", { name: "YouTube" }).click();
  await guard.getByLabel("Add another app").fill("Duolingo");
  await guard.getByRole("button", { name: "Add app" }).click();
  await expect(guard.getByRole("button", { name: "TikTok" })).toHaveAttribute("aria-pressed", "true");
  await expect(guard.getByRole("button", { name: "Remove Duolingo" })).toBeVisible();
  // No VAPID keys in tests: the server says reminders aren't switched on.
  await expect(guard.getByText("Reminders aren't switched on for this Stickwell server yet.")).toBeVisible();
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

test("android app: the native scroll guard is set up from Settings, no phone automation needed", async ({ page }) => {
  // A stand-in for the Android app's Capacitor bridge and its ScrollGuard plugin.
  await page.addInitScript(() => {
    const w = window as unknown as { __calls: [string, unknown][]; Capacitor: unknown };
    w.__calls = [];
    const state = { usageAccess: false, overlay: false, notifications: false, enabled: false, watching: [] as string[] };
    w.Capacitor = {
      isNativePlatform: () => true,
      isPluginAvailable: (n: string) => n === "ScrollGuard",
      nativePromise: async (plugin: string, method: string, opts?: { enabled?: boolean; apps?: string[] }) => {
        w.__calls.push([method, opts ?? null]);
        if (method === "openUsageAccess") state.usageAccess = true;
        if (method === "requestNotifications") state.notifications = true;
        if (method === "configure") {
          state.enabled = !!opts?.enabled;
          state.watching = opts?.enabled ? (opts.apps ?? []) : [];
          return { ...state, missing: [] };
        }
        return { ...state };
      },
    };
  });
  await passAgeGate(page);
  await page.goto("/settings#scroll-guard");
  const guard = page.getByRole("region", { name: "Scroll guard" });
  await guard.getByRole("button", { name: "TikTok" }).click();
  // The browser-only parts (push times, Shortcuts steps) are replaced by the native setup.
  await expect(guard.getByRole("heading", { name: "Catch me when I open them" })).toBeVisible();
  await expect(guard.getByText("Reminders at scroll time")).toHaveCount(0);
  const turnOn = guard.getByRole("button", { name: "Turn on" });
  await expect(turnOn).toBeDisabled(); // needs usage access first
  await guard.getByRole("button", { name: "Open settings" }).first().click();
  // Coming back from Android settings refreshes the steps.
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await guard.getByRole("button", { name: "Allow" }).click();
  await expect(turnOn).toBeEnabled();
  await turnOn.click();
  await expect(guard.getByText("On for tiktok")).toBeVisible();
  const configure = await page.evaluate(() => (window as unknown as { __calls: [string, { apps: string[]; due: number[]; fresh: number }][] }).__calls.find((c) => c[0] === "configure")?.[1]);
  expect(configure?.apps).toEqual(["tiktok"]);
  expect(Array.isArray(configure?.due)).toBe(true);
  expect(configure!.fresh).toBeGreaterThan(0); // the sample notebook has connections to learn

  // The nudge page's "Not now" hands control back to the app that was opened.
  await page.goto("/nudge?app=tiktok");
  await page.getByRole("button", { name: "Not now" }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __calls: [string][] }).__calls.some((c) => c[0] === "back"))).toBe(true);
});
