// When testing a protected Vercel deployment, visit its share link once and
// reuse the auth cookie in every test (E2E_SHARE_URL=https://…?_vercel_share=…).
import { chromium, type FullConfig } from "@playwright/test";

export const AUTH_FILE = "e2e/.auth/share.json";

export default async function globalSetup(_config: FullConfig) {
  const share = process.env.E2E_SHARE_URL;
  if (!share) return;
  const browser = await chromium.launch();
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto(share);
  await ctx.storageState({ path: AUTH_FILE });
  await browser.close();
}
