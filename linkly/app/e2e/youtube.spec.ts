import { expect, test } from "./fixtures";
import { passAgeGate } from "./helpers";

const LINK = "https://www.youtube.com/watch?v=aircAruvnKk";
const SAID = "The sun heats water in the oceans and it turns into vapor, which is called evaporation. Higher up the vapor cools into droplets and forms clouds, called condensation.";

test("a pasted YouTube link becomes notes", async ({ page }) => {
  await page.route("**/oembed?**", (r) => r.fulfill({ json: { title: "The water cycle" } }));
  await page.route("**/api/youtube", (r) => r.fulfill({ json: { text: SAID } }));
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByRole("button", { name: "YouTube" }).click();
  await page.getByLabel("YouTube link").fill("https://example.com");
  await page.getByRole("button", { name: "Add video" }).click();
  await expect(page.getByText("That isn’t a YouTube video link")).toBeVisible();
  await page.getByLabel("YouTube link").fill(LINK);
  await page.getByRole("button", { name: "Add video" }).click();
  await expect(page.getByRole("list", { name: "Added" })).toContainText("The water cycle");
  await expect(page.locator("#source")).toHaveValue(SAID);
  await page.getByRole("button", { name: "Make my notes" }).click();
  await expect(page).toHaveURL(/\/nb\//, { timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "The water cycle" }).first()).toBeVisible();
});

test("without an AI key a video says what to do instead", async ({ page }) => {
  await page.route("**/oembed?**", (r) => r.abort());
  await page.route("**/api/youtube", (r) => r.fulfill({ status: 501, json: { error: "add a free Gemini key in Settings" } }));
  await passAgeGate(page);
  await page.goto("/new");
  await page.locator("#source").fill(LINK);
  await expect(page.getByRole("list", { name: "Added" })).toContainText("Gemini key");
  await expect(page.locator("#source")).toHaveValue("");
});
