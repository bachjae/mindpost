import { test, expect } from "./fixtures";
import { conceptLabels, createLinkViaDialog, createNotebookFromText, GOOD_ANSWER, openFirstMap, sendAnswer, waitForNotebookSaved, writeNotebooks } from "./helpers";

test("deep session completes, then a due link shows as fading and feeds rescue", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water Cycle");

  // Rescue with nothing due: empty state.
  await page.goto("/session?mode=rescue");
  await expect(page.getByRole("heading", { name: /No fading stars right now/ })).toBeVisible();

  // Add a new (never quizzed) link, then leave the tutor without answering.
  await page.goto(`/nb/${id}`);
  await openFirstMap(page);
  const [a, b] = await conceptLabels(page);
  await createLinkViaDialog(page, a, b);
  await page.getByRole("button", { name: "Skip for now" }).click();
  await waitForNotebookSaved(page, id);
  await page.waitForTimeout(600);

  // Deep session from home.
  await page.goto("/home");
  await page.getByRole("link", { name: /Deep session/ }).click();
  await page.waitForURL("**/session?mode=deep");
  await expect(page.getByRole("heading", { name: "Deep session" })).toBeVisible();
  await expect(page.getByText("1 / 2")).toBeVisible();
  await sendAnswer(page, GOOD_ANSWER);
  await page.getByRole("button", { name: "Continue" }).click();
  // One "make a connection" card per notebook with loose concepts (Water Cycle + the onboarding sample).
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  await expect(page.getByRole("heading", { name: "Make a new connection" })).toBeVisible();
  while (await skip.isVisible()) await skip.click();
  await expect(page.getByRole("heading", { name: "Session complete!" })).toBeVisible();
  await expect(page.getByText("reviewed", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Done" })).toBeVisible();

  // Make the link due by editing IndexedDB.
  await page.waitForTimeout(700);
  await writeNotebooks(page, (nbs) => {
    for (const nb of nbs) for (const m of nb.maps) for (const l of m.links) if (l.card) l.card.due = new Date(Date.now() - 3 * 86_400_000).toISOString();
    return nbs;
  });
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: /1 star is fading/ })).toBeVisible();
  await page.getByRole("link", { name: "5-min rescue" }).click();
  await page.waitForURL("**/session?mode=rescue");
  await expect(page.getByRole("heading", { name: "5-min rescue" })).toBeVisible();
  await expect(page.getByText("1 / 1")).toBeVisible();
  await expect(page.getByText("Lin is asking about")).toBeVisible();
});
