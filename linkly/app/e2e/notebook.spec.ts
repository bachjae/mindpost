import { test, expect } from "./fixtures";
import { conceptLabels, createLinkViaDialog, createNotebookFromText, openFirstMap, sendAnswer } from "./helpers";

test("notebook: build, link, wrong answers, reveal, weak, myth, bust", async ({ page }) => {
  await createNotebookFromText(page, "Water Cycle");
  await expect(page.getByRole("heading", { name: "Concept maps" })).toBeVisible();
  const mapCards = page.locator('a[href*="/map/"]');
  expect(await mapCards.count()).toBeGreaterThan(0);
  await expect(page.getByText(/\d+ concepts · \d+ links/).first()).toBeVisible();

  await openFirstMap(page);
  const nodeCount = await page.locator(".react-flow__node").count();
  expect(nodeCount).toBeGreaterThanOrEqual(3);
  const [a, b, c] = await conceptLabels(page);

  await createLinkViaDialog(page, a, b);
  const panel = page.getByRole("complementary", { name: "Lin tutor" });
  await sendAnswer(page, "bananas are purple fruit");
  await expect(panel.getByText("Hint 1 of 2")).toBeVisible();
  await sendAnswer(page, "bananas are purple fruit");
  await expect(panel.getByText("Hint 2 of 2")).toBeVisible();
  await expect(panel.getByText("Answer", { exact: true })).toHaveCount(0);
  await sendAnswer(page, "bananas are purple fruit");
  await expect(panel.getByText("Answer", { exact: true })).toBeVisible();
  await expect(panel.getByText("Check", { exact: true })).toBeVisible();

  // Check question
  await sendAnswer(page, "because the notes describe how these two ideas relate");
  await expect(panel.getByText("We'll come back to this link soon")).toBeVisible();
  await panel.getByRole("button", { name: "Continue" }).click();
  await expect(panel).toHaveCount(0);

  // The third wrong answer already carries >=2 prior wrong answers, so a myth is spotted.
  await expect(page.getByText(/Lin spotted a myth/).first()).toBeVisible();

  // List view groups links by state; the missed link shows as weak.
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("button", { name: new RegExp(`${a}.*${b}.*Weak`) })).toBeVisible();
  await page.getByRole("button", { name: "Map", exact: true }).click();

  // Second link, two more wrong answers.
  await createLinkViaDialog(page, b, c, "causes");
  await sendAnswer(page, "bananas are purple fruit");
  await sendAnswer(page, "bananas are purple fruit");
  await expect(panel.getByText("Hint 2 of 2")).toBeVisible();

  // Myth card on the notebook page.
  await page.goBack();
  await page.waitForURL(/\/nb\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Myth cards" })).toBeVisible();
  const bust = page.getByRole("button", { name: /Bust it/ }).first();
  await expect(bust).toBeVisible();
  await bust.click();
  const modal = page.getByRole("dialog", { name: "Bust a myth" });
  await expect(modal.getByText("Some students believe")).toBeVisible();
  await sendAnswer(page, "bananas are purple fruit");
  await expect(modal.getByText("Hint")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
});
