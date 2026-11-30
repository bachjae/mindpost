import { defineConfig, devices } from "@playwright/test";

const share = process.env.E2E_SHARE_URL;

export default defineConfig({
  globalSetup: "./e2e/global-setup.ts",
  testDir: "e2e",
  outputDir: "e2e/.results",
  fullyParallel: false,
  workers: 2,
  retries: 0,
  // A notebook is opened as soon as its notes are written and finished in the background: tests wait for that too.
  timeout: 60_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? (share ? new URL(share).origin : "http://localhost:3100"),
    storageState: share ? "e2e/.auth/share.json" : undefined,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /mobile/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /mobile/ },
  ],
});
