<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Linkly: notes for agents

- Run `npm run check` (lint + typecheck + unit tests) before you finish. `npx tsc` alone fails until `next typegen` has run; `npm run typecheck` does both.
- E2E: `npm run build && npx next start -p 3100 &` then `npx playwright test --trace off`. Tests use the demo AI (`src/lib/ai/mock.ts`), so changes to it can change what e2e sees.
- Every AI feature is a task in `src/lib/ai/schemas.ts` (zod in/out), with a prompt in `prompts.ts`. Providers: Gemini, Ollama, the demo mock (server) and the on-device model (`src/lib/ai/local/`, client). A new task needs a schema, a prompt and a mock handler; check its token budget in `maxTokensFor` (`local/run.ts`).
- Model output always goes through `parseTaskOutput` / `askWithRetries` in `json.ts` (repair, conform, quality checks). Don't parse model JSON elsewhere.
- UI copy is plain, short, second person, no jargon ("connections", not "edges"). The design is greyscale only (e2e checks for saturated colour on the landing page).
- Guest data lives in IndexedDB (`src/lib/store/idb.ts`); writes are debounced 400 ms.
- Product docs: `../README.md`, `../docs/spec.md`, `../docs/decisions.md`.
