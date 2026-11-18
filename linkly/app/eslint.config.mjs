import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // E2E helpers read untyped IndexedDB data from the browser.
  { files: ["e2e/**"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    // Other build folders: the Android app's pages (scripts/build-mobile.mjs) and any NEXT_DIST_DIR build.
    ".next-*/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "e2e/.results/**",
    "playwright-report/**",
  ]),
]);

export default eslintConfig;
