import type { Page } from "@playwright/test";
import { expect } from "./fixtures";

export const WATER_NOTES = `Water Cycle
Evaporation: the sun heats water in oceans and lakes and turns it into water vapor that rises into the air.
Condensation: as water vapor rises it cools and changes into tiny droplets that form clouds.
Precipitation: when cloud droplets grow heavy they fall as rain, snow, sleet or hail.
Runoff: water that flows over the land surface into streams and rivers and returns to the ocean.
Infiltration: water soaks into the soil and becomes groundwater stored in underground aquifers.
Transpiration: plants absorb water through their roots and release vapor from their leaves.
The sun provides the energy that drives the whole water cycle, lifting water from the surface into the atmosphere.
Groundwater slowly moves through rock and eventually feeds springs, lakes and rivers.
Clouds are carried by wind across the planet, so rain can fall far away from where the water evaporated.`;

export async function passAgeGate(page: Page, year = new Date().getFullYear() - 30) {
  await page.goto("/onboarding");
  const demo = page.getByText("Photosynthesis (sample notes)");
  await page.locator("#birth-year").or(demo).first().waitFor();
  if (await page.locator("#birth-year").isVisible()) {
    await page.getByLabel("Birth month").selectOption("6");
    await page.getByLabel("Birth year").selectOption(String(year));
    await page.getByRole("button", { name: "Continue" }).click();
  }
  // After the age check the student picks: own notes, or the 1-minute sample.
  const sample = page.getByRole("button", { name: "Try a 1-minute sample first" });
  await sample.or(demo).first().waitFor();
  if (await sample.isVisible()) await sample.click();
  await expect(demo).toBeVisible();
  // The store debounces writes to IndexedDB; wait so a following full navigation keeps the profile.
  await expect.poll(() => readKv(page, "profile").then((p: any) => !!p?.ageConfirmed)).toBe(true);
}

/** Passes the age gate (if needed) and builds a notebook from pasted notes. Lands on /nb/<id>. Returns the id. */
export async function createNotebookFromText(page: Page, title: string, notes: string = WATER_NOTES): Promise<string> {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Your notes").fill(notes);
  await page.getByRole("button", { name: "Build my study set" }).click();
  // New notebooks open on the first map's lesson (or the notebook page if Lin found no links).
  await page.waitForURL(/\/nb\/[^/]+(\/learn\/[^/]+)?$/);
  const id = page.url().split("/nb/")[1].split("/")[0];
  await waitForNotebookSaved(page, id);
  if (page.url().includes("/learn/")) await page.goto(`/nb/${id}`);
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  return id;
}

/** After "Build my study set": wait for the lesson (or notebook) page, then open the notebook page. Returns the id. */
export async function landOnNotebook(page: Page): Promise<string> {
  await page.waitForURL(/\/nb\/[^/]+(\/learn\/[^/]+)?$/);
  const id = page.url().split("/nb/")[1].split("/")[0];
  await waitForNotebookSaved(page, id);
  if (page.url().includes("/learn/")) await page.goto(`/nb/${id}`);
  return id;
}

/** The store debounces writes (400ms); wait until the notebook is in IndexedDB so full reloads keep it. */
export async function waitForNotebookSaved(page: Page, id: string) {
  await expect.poll(async () => ((await readKv(page, "notebooks")) ?? []).some((n: any) => n.id === id)).toBe(true);
}

/** Opens the first map of the current notebook page. */
export async function openFirstMap(page: Page) {
  await page.locator('a[href*="/map/"]').first().click();
  await page.waitForURL(/\/map\//);
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

/** Create a link through the "Link" dialog. */
export async function createLinkViaDialog(page: Page, from: string, to: string, typeLabel = "leads to") {
  await page.getByRole("button", { name: "Link", exact: true }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("From concept").selectOption({ label: from });
  await dlg.getByLabel("To concept").selectOption({ label: to });
  await dlg.getByRole("button", { name: typeLabel, exact: true }).click();
  await dlg.getByRole("button", { name: "Connect & quiz me" }).click();
  await expect(page.getByRole("complementary", { name: "Lin tutor" })).toBeVisible();
  await expect(page.locator("#answer-box")).toBeEnabled();
}

export async function sendAnswer(page: Page, text: string) {
  const box = page.locator("#answer-box");
  await expect(box).toBeEnabled();
  await box.fill(text);
  await box.press("Enter");
}

export async function conceptLabels(page: Page): Promise<string[]> {
  // React Flow renders each node's aria-label as "<label>. <status>".
  const aria = await page.locator(".react-flow__node").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  return aria.map((a) => a.split(". ")[0].trim());
}

/** Reads the guest notebooks from IndexedDB. */
export function readNotebooks(page: Page) {
  return page.evaluate(
    () =>
      new Promise<any[]>((resolve, reject) => {
        const req = indexedDB.open("linkly");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const g = req.result.transaction("kv").objectStore("kv").get("notebooks");
          g.onsuccess = () => resolve(g.result ?? []);
          g.onerror = () => reject(g.error);
        };
      }),
  );
}

export function readKv(page: Page, key: string) {
  return page.evaluate(
    (k) =>
      new Promise<any>((resolve, reject) => {
        const req = indexedDB.open("linkly");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const g = req.result.transaction("kv").objectStore("kv").get(k);
          g.onsuccess = () => resolve(g.result);
          g.onerror = () => reject(g.error);
        };
      }),
    key,
  );
}

/** Wait until the debounced store write has put the notebooks into IndexedDB. */
export async function flushStore(page: Page) {
  await page.waitForTimeout(700);
}

/** An answer that overlaps heavily with WATER_NOTES, so the demo AI grades it correct. */
export const GOOD_ANSWER = WATER_NOTES.split("\n").slice(0, 6).join(" ");

/** Rewrite the guest notebooks in IndexedDB. */
export function writeNotebooks(page: Page, fn: (nbs: any[]) => any[]) {
  return page.evaluate(
    (src) =>
      new Promise<void>((resolve, reject) => {
        const mutate = new Function("nbs", `return (${src})(nbs)`) as (n: any[]) => any[];
        const req = indexedDB.open("linkly");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const store = req.result.transaction("kv", "readwrite").objectStore("kv");
          const g = store.get("notebooks");
          g.onsuccess = () => {
            const put = store.put(mutate(g.result ?? []), "notebooks");
            put.onsuccess = () => resolve();
            put.onerror = () => reject(put.error);
          };
        };
      }),
    fn.toString(),
  );
}

/** Wait for the first question of a session. */
export async function board(page: Page) {
  // Sessions now open straight on the first question.
  await expect(page.locator("#answer-box")).toBeVisible();
}
