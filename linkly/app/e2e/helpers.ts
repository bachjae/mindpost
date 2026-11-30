import type { Page } from "@playwright/test";
import { expect } from "./fixtures";
import { demoNotebook } from "../src/lib/demo";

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

/**
 * Answers the age question. First-time users land on New notebook with an empty shelf; for tests that
 * need something to study, the photosynthesis fixture notebook is then put on the shelf and opened.
 */
export async function passAgeGate(page: Page, year = new Date().getFullYear() - 30, opts: { sample?: boolean } = { sample: true }) {
  await page.goto("/onboarding");
  await page.getByLabel("Birth month").selectOption("6");
  await page.getByLabel("Birth year").selectOption(String(year));
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL(/\/new\/?$/);
  // The store debounces writes to IndexedDB; wait so a following full navigation keeps the profile.
  await expect.poll(() => readKv(page, "profile").then((p: any) => !!p?.onboarded)).toBe(true);
  if (opts.sample === false) return;
  const nb = demoNotebook();
  await writeNotebooks(page, `(nbs) => [${JSON.stringify(nb)}, ...nbs]` as never);
  await page.goto(`/nb/${nb.id}`);
  await expect(page.getByRole("heading", { name: "Photosynthesis (sample)", level: 1 })).toBeVisible();
}

/** Passes the age gate and builds a notebook from pasted notes. Lands on /nb/<id>. Returns the id. */
export async function createNotebookFromText(page: Page, title: string, notes: string = WATER_NOTES): Promise<string> {
  await passAgeGate(page);
  await page.goto("/new");
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("Your notes").fill(notes);
  await page.getByRole("button", { name: "Make my notes" }).click();
  await page.waitForURL(/\/nb\/[^/]+$/);
  const id = page.url().split("/nb/")[1];
  await waitForNotebookSaved(page, id);
  await expect(page.getByRole("heading", { name: title, level: 1 })).toBeVisible();
  // The notebook opens on its notes; cards, quiz questions and diagrams are made in the background. Wait for them.
  await expect.poll(async () => ((await readKv(page, "notebooks")) ?? []).find((n: any) => n.id === id)?.pending?.length ?? 0, { timeout: 30_000 }).toBe(0);
  await flushStore(page);
  return id;
}

/** The store debounces writes (400ms); wait until the notebook is in IndexedDB so full reloads keep it. */
export async function waitForNotebookSaved(page: Page, id: string) {
  await expect.poll(async () => ((await readKv(page, "notebooks")) ?? []).some((n: any) => n.id === id)).toBe(true);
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
