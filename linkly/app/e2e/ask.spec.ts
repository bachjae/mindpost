import { test, expect } from "./fixtures";
import { createNotebookFromText, sendAnswer } from "./helpers";

test("Ask Lin never reveals before 3 real attempts", async ({ page }) => {
  const id = await createNotebookFromText(page, "Water Cycle");
  await page.getByRole("link", { name: "Ask Lin" }).click();
  await page.waitForURL(`**/nb/${id}/ask`);
  const log = page.getByRole("log", { name: "Conversation with Lin" });
  const attempts = (n: number) => page.getByText(`Attempts: ${n}/3`);

  await sendAnswer(page, "Why does evaporation happen in the water cycle?");
  await expect(log.getByText("Good question")).toBeVisible();
  await expect(attempts(0)).toBeVisible();

  // Low-effort reply: Lin nudges, attempt meter does not move.
  await sendAnswer(page, "idk");
  await expect(log.getByText("get there together")).toBeVisible();
  await expect(attempts(0)).toBeVisible();

  for (let n = 1; n <= 3; n++) {
    await sendAnswer(page, "bananas are purple fruit");
    await expect(attempts(n)).toBeVisible();
    // No reveal ("Answer" label) before the 3 attempts are used up.
    await expect(log.getByText("Answer", { exact: true })).toHaveCount(0);
  }
  await expect(page.getByText("Lin can reveal now")).toBeVisible();

  // Next message lets Lin reveal.
  await sendAnswer(page, "bananas are purple fruit please tell me");
  await expect(log.getByText("Answer", { exact: true })).toBeVisible();
  await expect(log.getByText("Here's what your notes say")).toBeVisible();
});
