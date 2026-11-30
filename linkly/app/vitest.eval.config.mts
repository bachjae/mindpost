import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

// Tries the AI prompts on a real model (see src/eval/notes.eval.ts). Slow, so it has its own config.
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./node_modules/server-only/empty.js", import.meta.url)),
    },
  },
  test: { environment: "node", include: ["src/eval/**/*.eval.ts"], testTimeout: 1_800_000, fileParallelism: false, sequence: { concurrent: false } },
});
