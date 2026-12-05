// Accounts + sync against a LOCAL Supabase (linkly/local). Runs only when
// E2E_CLOUD_URL is set, e.g.:
//   E2E_CLOUD_URL=http://localhost:3300 npx playwright test e2e/cloud.spec.ts
import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { passAgeGate } from "./helpers";

const BASE = process.env.E2E_CLOUD_URL;
const DB = process.env.E2E_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";

test.skip(!BASE, "Set E2E_CLOUD_URL to run cloud tests against a local Supabase");
test.use({ baseURL: BASE });
test.describe.configure({ mode: "serial" });

function sql(query: string): string {
  return execFileSync("psql", [DB, "-t", "-A", "-c", query], { encoding: "utf8" }).trim();
}

async function latestLink(email: string): Promise<string> {
  for (let i = 0; i < 30; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`);
    const data = (await res.json()) as { messages?: { ID: string }[] };
    if (data.messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${data.messages[0].ID}`)).json()) as { HTML: string; Text: string };
      const m = (msg.HTML || msg.Text).match(/href="([^"]+verify[^"]+)"/) ?? (msg.Text || "").match(/(http\S+verify\S+)/);
      if (m) return m[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("No sign-in email arrived");
}

async function signIn(page: Page, email: string) {
  await fetch(`${MAILPIT}/api/v1/messages`, { method: "DELETE" });
  await new Promise((r) => setTimeout(r, 1200)); // auth allows one link per address per second
  await page.goto(`${BASE}/login`);
  await page.getByRole("textbox", { name: /email/i }).fill(email);
  // Google isn't switched on in the local Supabase, so the button stays hidden (it would lead to a raw error page).
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
  await page.getByRole("button", { name: /email me a sign-in link/i }).click();
  await expect(page.getByText(/check your inbox/i)).toBeVisible();
  await page.goto(await latestLink(email));
  await page.waitForURL(/\/home/);
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveCount(0);
}

const email = `student${Date.now()}@example.com`;

test("guest data moves into the account and syncs", async ({ page }) => {
  // Guest: pass the age gate (new users start with no notebooks) and put the sample notebook on the shelf.
  await passAgeGate(page);
  await page.goto(`${BASE}/home`);
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();

  await signIn(page, email);
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
  const uid = sql(`select id from auth.users where email='${email}'`);
  expect(uid).not.toBe("");
  await expect.poll(() => sql(`select count(*) from notebooks where user_id='${uid}'`)).toBe("1");
  await expect.poll(() => sql(`select (data->>'ageConfirmed') from profiles where user_id='${uid}'`)).toBe("true");

  // Edit: connect two concepts on the sample map -> saved to the database.
  await page.getByRole("link", { name: /Photosynthesis \(sample\)/ }).click();
  await page.getByRole("link", { name: "Edit ideas and connections" }).click();
  await page.getByRole("button", { name: /^Link$/ }).click();
  await page.getByLabel("From concept").selectOption({ label: "Water" });
  await page.getByLabel("To concept").selectOption({ label: "Oxygen" });
  await page.getByRole("button", { name: "produces" }).click();
  await page.getByRole("button", { name: /Connect & quiz me/ }).click();
  // The sample already has Lin's dashed Water -> Oxygen link; the student's link replaces it.
  const studentLinks = () =>
    sql(
      `select count(*) from notebooks n, jsonb_array_elements(n.data->'maps'->0->'links') l where n.user_id='${uid}' and l->>'source'='c_h2o' and l->>'target'='c_o2' and coalesce(l->>'status','real')='real'`,
    );
  await expect.poll(studentLinks, { timeout: 10_000 }).toBe("1");
});

test("data survives sign-out and comes back on sign-in", async ({ page }) => {
  await signIn(page, email);
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
  await page.goto(`${BASE}/settings`);
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.goto(`${BASE}/home`);
  // Signed out: guest mode on this device has no notebooks (they moved to the account).
  await page.waitForURL(/\/(home|onboarding)/);
  await signIn(page, email);
  await expect(page.getByRole("link", { name: /Photosynthesis \(sample\)/ })).toBeVisible();
});

test("share link works for anyone, without progress", async ({ page, browser }) => {
  await signIn(page, email);
  await page.getByRole("link", { name: /Photosynthesis \(sample\)/ }).click();
  // Sharing lives on the Notes tab.
  await page.getByRole("navigation", { name: "Notebook" }).getByRole("link", { name: "Notes" }).click();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByRole("button", { name: /create link/i }).click();
  const url = await page.getByRole("textbox", { name: "Share link" }).inputValue();
  expect(url).toContain("/s/");
  const shareId = url!.trim().split("/s/")[1];
  expect(sql(`select count(*) from shares where id='${shareId}'`)).toBe("1");
  expect(sql(`select count(*) from shares where id='${shareId}' and data->'maps'->0->'links'->0->'card' = 'null'::jsonb`)).toBe("1");

  const other = await browser.newContext();
  const p2 = await other.newPage();
  await p2.goto(`${BASE}/s/${shareId}`);
  await expect(p2.getByText("Photosynthesis (sample)").first()).toBeVisible();
  await expect(p2.getByText(/Water.*produces.*Oxygen/)).toBeVisible();
  await other.close();
});

test("reminder opt-in is stored, and deleting the account removes everything", async ({ page }) => {
  await signIn(page, email);
  const uid = sql(`select id from auth.users where email='${email}'`);
  await page.goto(`${BASE}/settings`);
  const toggle = page.getByRole("switch", { name: /email me/i });
  await toggle.click();
  await expect.poll(() => sql(`select email_nudges from profiles where user_id='${uid}'`)).toBe("t");

  await page.getByRole("navigation", { name: "Settings" }).getByRole("link", { name: "Your data" }).click();
  await page.getByRole("button", { name: /delete all my data/i }).click();
  const confirmBox = page.getByRole("textbox", { name: /delete/i });
  if (await confirmBox.count()) await confirmBox.fill("DELETE");
  await page.getByRole("button", { name: /^delete/i }).last().click();
  await expect.poll(() => sql(`select count(*) from auth.users where id='${uid}'`), { timeout: 10_000 }).toBe("0");
  expect(sql(`select count(*) from notebooks where user_id='${uid}'`)).toBe("0");
  expect(sql(`select count(*) from profiles where user_id='${uid}'`)).toBe("0");
});
