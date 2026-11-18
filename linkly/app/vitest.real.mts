import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
const app = "/home/user/projects/linkly/app/";
export default defineConfig({
  resolve: { alias: { "@": app + "src", "server-only": app + "node_modules/server-only/empty.js" } },
  test: { environment: "node", include: ["src/test/tmp/**/*.test.ts"], root: app, testTimeout: 4 * 3600_000 },
});
