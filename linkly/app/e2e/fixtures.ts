import { test as base, expect } from "@playwright/test";

/** Fails any test that throws an uncaught page error. */
let counter = 0;

export const test = base.extend<{ pageErrors: string[]; uniqueClient: void }>({
  // The AI route rate-limits per IP; give every test its own client address so suites don't trip it.
  uniqueClient: [
    async ({ page }, use, info) => {
      const ip = `10.${info.workerIndex % 250}.${(++counter) % 250}.${Math.floor(Math.random() * 250)}`;
      await page.route("**/api/ai/**", (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": ip } }));
      await use();
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "unexpected pageerror(s)").toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
