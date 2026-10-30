import { test as base, expect } from "@playwright/test";

/** Fails any test that throws an uncaught page error. */
export const test = base.extend<{ pageErrors: string[] }>({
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
