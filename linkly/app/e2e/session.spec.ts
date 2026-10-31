import { test, expect } from "./fixtures";
import { board, createNotebookFromText, GOOD_ANSWER, readNotebooks, sendAnswer, waitForNotebookSaved, writeNotebooks } from "./helpers";

test("study: pick a length, explain Lin's ghost links, challenge one, then reviews come back first", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water Cycle");

  // Lin drew dashed links from the notes.
  const nbs = await readNotebooks(page);
  const water = nbs.find((n: any) => n.id === id);
  const ghosts = water.maps.flatMap((m: any) => m.links).filter((l: any) => l.status === "ghost");
  expect(ghosts.length).toBeGreaterThan(0);

  await page.goto("/home");
  await page.getByRole("radio", { name: "5 min", exact: true }).click();
  await expect(page.getByText(/new ready/)).toBeVisible();
  await page.getByRole("button", { name: "Start studying" }).click();
  await page.waitForURL("**/session?min=5");
  // The session is a trip: from a station to another along real links.
  await expect(page.getByRole("heading", { level: 1 })).toContainText(" to ");
  await board(page);
  await expect(page.getByRole("heading", { name: "5-minute study" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Session route" })).toBeVisible();
  await expect(page.getByRole("timer", { name: "Time left" })).toContainText(/^[45]:\d\d$/);

  // First item: a ghost link to explain.
  await expect(page.getByText("Lin thinks these are linked")).toBeVisible();
  await expect(page.getByText("Explain", { exact: true })).toBeVisible();
  await sendAnswer(page, GOOD_ANSWER);
  await expect(page.getByText(/Link added to your map|We'll practice this one again/)).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();

  // Second item: argue it isn't related.
  await expect(page.getByText("Lin thinks these are linked")).toBeVisible();
  await page.getByRole("button", { name: "These aren't related" }).click();
  await expect(page.getByText("Okay, convince me!")).toBeVisible();
  await sendAnswer(page, "My notes never say these two are connected at all.");
  // The demo AI keeps the link if a sentence mentions both, else removes it. Either way Lin answers.
  const removed = page.getByText("Link removed");
  const kept = page.getByText(/your notes do connect them/);
  await expect(removed.or(kept)).toBeVisible();
  if (await kept.isVisible()) {
    await page.getByRole("button", { name: "Skip for now" }).click();
  } else {
    await page.getByRole("button", { name: "Continue" }).click();
  }

  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "Session complete!" })).toBeVisible();
  await expect(page.getByText(/new links?$/)).toBeVisible();
  await waitForNotebookSaved(page, id);
  await page.waitForTimeout(700);

  // The explained link is now real.
  const after = (await readNotebooks(page)).find((n: any) => n.id === id);
  expect(after.maps.flatMap((m: any) => m.links).some((l: any) => l.status === "real" && l.card)).toBe(true);

  // Make it due: home says a star is fading and the review comes first.
  await writeNotebooks(page, (all) => {
    for (const nb of all) for (const m of nb.maps) for (const l of m.links) if (l.card) l.card.due = new Date(Date.now() - 3 * 86_400_000).toISOString();
    return all;
  });
  await page.goto("/home");
  await expect(page.getByRole("heading", { name: /1 station is fading/ })).toBeVisible();
  await expect(page.getByText(/1 to review/)).toBeVisible();
  await page.getByRole("button", { name: "Start studying" }).click();
  await board(page);
  // The route mixes the review in with new links; ride until we reach it.
  const review = page.getByText("Lin is asking about");
  for (let i = 0; i < 12 && !(await review.isVisible()); i++) {
    await expect(page.getByText(/Lin thinks these are linked|Lin is asking about/)).toBeVisible();
    if (await review.isVisible()) break;
    await page.getByRole("button", { name: "Skip for now" }).click();
  }
  await expect(review).toBeVisible();
  // A link answered once before gets an "apply it" question, not the same "why" again.
  await expect(page.getByText("Apply it", { exact: true })).toBeVisible();
});

test("exam date paces learning and unlocks a practice test", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water Cycle");
  const d = new Date();
  d.setDate(d.getDate() + 3);
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await page.getByLabel("Exam date").fill(key);
  await expect(page.getByText("Exam in 3 days")).toBeVisible();
  await expect(page.getByText(/still to learn: about \d+ a day/)).toBeVisible();

  await page.getByRole("link", { name: "Take a practice test" }).click();
  await page.waitForURL(`**/session?test=${id}`);
  await expect(page.getByRole("heading", { name: /Practice test: Water Cycle/ })).toBeVisible();
  await expect(page.getByText("Practice test", { exact: true })).toBeVisible();
  // One try per question, then Lin shows the answer.
  await sendAnswer(page, "bananas are purple fruit");
  await expect(page.getByText("Answer", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByRole("heading", { name: "Practice test done!" })).toBeVisible();
  await expect(page.getByText("correct on the first try")).toBeVisible();

  // Clearing the date hides the countdown.
  await page.goto(`/nb/${id}`);
  await page.getByRole("button", { name: "Clear exam date" }).click();
  await expect(page.getByText("Exam in 3 days")).toHaveCount(0);
});

test("old session links still work", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  await page.goto("/session?mode=deep");
  await board(page);
  await expect(page.getByRole("heading", { name: "25-minute study" })).toBeVisible();
});
