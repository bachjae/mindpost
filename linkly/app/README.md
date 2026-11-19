# Linkly web app

Next.js 16 app for Linkly. Product overview, AI setup and deployment: [`../README.md`](../README.md).

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: everything works without it (guest mode, demo AI)
npm run dev                  # http://localhost:3000
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run check` | Lint + typecheck + unit tests (run before pushing) |
| `npm run typecheck` | Generates route types (`next typegen`), then `tsc --noEmit` |
| `npm test` / `npm run test:watch` | Unit tests (vitest, `src/test/`) |
| `npm run build && npx next start -p 3100 &` then `npm run e2e` | End-to-end tests (Playwright, `e2e/`) |

## Where things live

| Path | What |
|---|---|
| `src/app/` | Pages (App Router). `api/ai/[task]` is the one AI endpoint. |
| `src/lib/ai/schemas.ts` | Input/output contract (zod) for every AI task |
| `src/lib/ai/prompts.ts` | Prompts per task |
| `src/lib/ai/{gemini,ollama,mock}.ts` | Server providers; `mock.ts` is the offline demo AI |
| `src/lib/ai/local/` | On-device AI (WebGPU, `public/ai-worker.js`) |
| `src/lib/ai/json.ts` | JSON repair + validation shared by all providers |
| `src/lib/store/` | Notebook store: IndexedDB for guests, Supabase when signed in |
| `src/lib/srs.ts` | Spaced repetition (FSRS) |
| `src/components/` | UI; `ui.tsx` holds the shared primitives |
