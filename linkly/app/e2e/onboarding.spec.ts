import { test, expect } from "./fixtures";
import { passAgeGate, readKv, sendAnswer } from "./helpers";

test("adult completes onboarding: demo map, connect, tutor, done, home", async ({ page }) => {
  await passAgeGate(page);
  await expect(page.locator(".react-flow__node")).toHaveCount(7);
  for (const l of ["Sunlight", "Chlorophyll", "Water", "Oxygen", "Carbon dioxide", "Glucose", "Stomata"]) {
    await expect(page.locator(".react-flow__node").filter({ hasText: l }).first()).toBeVisible();
  }

  // Lin already drew dashed links; the coach asks the student to explain the first one.
  await expect(page.getByText("dashed links")).toBeVisible();
  await page.getByRole("button", { name: "Explain it" }).click();

  const panel = page.getByRole("complementary", { name: "Lin tutor" });
  await expect(panel).toBeVisible();
  await expect(panel.getByText("Lin thinks these are linked")).toBeVisible();
  await expect(panel.getByText("I think Sunlight leads to Glucose")).toBeVisible();

  // Low-effort answer: nudged, not counted as an attempt (no hint, no reveal).
  await sendAnswer(page, "idk");
  await expect(panel.getByText("Give it a real try")).toBeVisible();
  await expect(panel.getByText("Hint")).toHaveCount(0);

  // Good answer using words from the demo notes.
  await sendAnswer(page, "Sunlight gives the plant light energy, and chlorophyll captures it so the plant can turn carbon dioxide into glucose, a sugar.");
  await expect(panel.getByText("That's the key reason")).toBeVisible();
  await panel.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "That's the Linkly way!" })).toBeVisible();
  await page.getByRole("link", { name: "Look around first" }).click();
  await page.waitForURL("**/home");
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
  await expect(page.getByLabel("1 day streak")).toBeVisible();
  await expect(page.getByRole("heading", { name: "1 DAY" })).toBeVisible();
});

test("under-13 is blocked and stays blocked after reload", async ({ page }) => {
  await page.goto("/onboarding");
  const year = new Date().getFullYear() - 12;
  await page.getByLabel("Birth month").selectOption("1");
  await page.getByLabel("Birth year").selectOption(String(year));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Linkly is for ages 13 and up" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("linkly:age-blocked-13"))).toBe("1");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Linkly is for ages 13 and up" })).toBeVisible();
  await expect(page.getByLabel("Birth year")).toHaveCount(0);

  // The app itself is still gated.
  await page.goto("/home");
  await page.waitForURL("**/onboarding");
  await expect(page.getByRole("heading", { name: "Linkly is for ages 13 and up" })).toBeVisible();
});

test("a 13-year-old gets in and can go straight to adding notes", async ({ page }) => {
  await page.goto("/onboarding");
  const now = new Date();
  // Turned 13 this month at the latest.
  await page.getByLabel("Birth month").selectOption(String(now.getMonth() + 1));
  await page.getByLabel("Birth year").selectOption(String(now.getFullYear() - 13));
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "How do you want to start?" })).toBeVisible();
  await page.getByRole("button", { name: "Add my own notes" }).click();
  await page.waitForURL("**/new");
  await expect(page.getByRole("heading", { name: "Add notes" })).toBeVisible();
  // One box, with every way to add notes next to it.
  await expect(page.getByLabel("Your notes")).toBeVisible();
  for (const name of ["Record audio", "Dictate"]) await expect(page.getByRole("button", { name })).toBeVisible();
  await expect(page.getByLabel("Choose an audio file")).toBeAttached();
  await expect(page.getByLabel(/Upload a file/)).toBeAttached();
});

test("notes with a course title, teacher and homework only become real ideas", async ({ page }) => {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Your notes").fill(
    `BIO 101 - Lecture 7: Cell Respiration\nProf. Martinez, Oct 12\n\nGlycolysis happens in the cytoplasm. One glucose molecule is split into two pyruvate molecules.\n\nThe Krebs cycle happens in the mitochondrial matrix. Pyruvate enters the Krebs cycle.\n\nATP synthase uses the proton gradient to make ATP.\n\nHomework: read chapter 9, problems 1-12 due Friday.`,
  );
  await page.getByRole("button", { name: "Build my study set" }).click();
  await page.waitForURL(/\/nb\/[^/]+/);
  const id = page.url().split("/nb/")[1].split("/")[0];
  await expect.poll(async () => ((await readKv(page, "notebooks")) ?? []).some((n: any) => n.id === id)).toBe(true);
  const nb = (await readKv(page, "notebooks")).find((n: any) => n.id === id);
  expect(nb.title).toBe("Cell Respiration");
  const labels: string[] = nb.maps.flatMap((m: any) => m.concepts.map((c: any) => c.label.toLowerCase()));
  for (const bad of ["bio 101", "martinez", "prof", "homework", "oct", "friday", "lecture"]) expect(labels).not.toContain(bad);
  expect(labels).toContain("glycolysis");
});
