# Linkly

Study by connecting ideas. Two buddies, Lin and Ky, turn your notes into a map of how ideas connect (dashed "ghost" links),
explain it visually (diagrams and a narrated walkthrough), then Lin asks you why each link holds until it clicks and Ky cheers you on.

- **Study** is one button (5, 15 or 25 minutes): reviews first, then something new, each question following on from the last.
- **Add notes** any way: type, upload a PDF or slides, snap a photo, record a lecture, pick an audio file, or dictate.
- **Progress**: how much of each notebook you know, and a map of your ideas that fills in as you learn them.
- **Free AI on your own device**: Lin's brain (Gemma 4) downloads once into the browser. No account, no key.
- For students aged 13 and up.
- **Exam date** per notebook paces new links and unlocks a practice test.
- Try the sample notes on *New notebook*: Periodic trends (chemistry) and Accounting basics.

- Spec: [`docs/spec.md`](docs/spec.md)
- Decisions (legal + tech): [`docs/decisions.md`](docs/decisions.md)
- Brand: [`docs/brand/`](docs/brand/)
- App: [`app/`](app/) (Next.js 16)
- Database: [`supabase/migrations/`](supabase/migrations/) (cloud), [`local/`](local/) (local Docker copy)

## Run locally (with a local database)

Needs **Node 20+**, **Git** and **Docker Desktop** (running). On Windows, use Git Bash or WSL.

```bash
git clone https://github.com/bachjae/projects.git
cd projects
git checkout claude/adoring-johnson-2nxx5g
./linkly/scripts/dev-local.sh
```

Then open http://localhost:3000. The script starts a local Supabase (Postgres + Auth) in Docker,
applies the migrations, writes `linkly/app/.env.local`, and runs the app.

- Sign in with any email: the sign-in link arrives in **Mailpit** at http://localhost:54324
- Browse the database in **Studio** at http://localhost:54323
- Stop the database: `cd linkly/local && npx supabase stop`

Without Docker you can still run the app in guest mode (data saved in the browser):

```bash
cd linkly/app && npm install && npm run dev
```

No AI key is needed. Open the app, go to **Settings → Lin's AI** (or the card on Home) and press **Download**: a Gemma 4 model
(2.6 to 3.9 GB, one time) is saved in the browser and runs on your device with WebGPU. Until then the app is in **basic mode**
(simple word matching, no real AI).

## AI options

| Option | Setup | Notes |
|---|---|---|
| **On this device** (recommended) | Press Download in the app | Needs a recent Chrome, Edge or Safari with WebGPU and about 6-8 GB of memory. Private, works offline. |
| Ollama | See below | Runs on your own computer; only you can use it. |
| Gemini API | `GEMINI_API_KEY` | Adults only under Google's terms: don't use it on a site open to 13-17 year olds (decision L1). |
| Basic mode | Nothing | Word matching. Fine for tests, poor for studying. |

Try the app's real prompts on the on-device model without a browser (CPU, slow but faithful):

```bash
cd linkly/app
npx tsx scripts/try-local-model.mts extract my-notes.txt   # notes -> ideas and links
npx tsx scripts/try-local-model.mts all                    # every tutor task
npx tsx scripts/try-speech.mts clip.wav                    # audio -> text
```

## Local AI with Ollama (optional)

1. Install Ollama from https://ollama.com/download and open it (or run `ollama serve`).
2. Download the model once (about 10 GB):
   ```bash
   ollama pull gemma4:e4b
   ```
3. Add these lines to `linkly/app/.env.local`, then restart `npm run dev`:
   ```
   AI_PROVIDER=ollama
   OLLAMA_MODEL=gemma4:e4b
   ```
4. Check **Settings → About**: it should say *Tutor AI: Local (Ollama · gemma4:e4b)*.

Tips: with a GPU or Apple Silicon each answer takes seconds; on a CPU-only machine it can take a few minutes
(tested on a 4-core cloud CPU: 2–5 minutes per tutor answer, about 7–10 minutes to read a page of notes or draw a
diagram; the first answer after starting Ollama also waits for the model to load). For faster testing use a smaller model
(`ollama pull gemma3:1b`, then `OLLAMA_MODEL=gemma3:1b`). This only works on your own computer:
friends using the Vercel site can't reach your Ollama. For them, use the same Gemma model through a free
Google AI Studio key (`GEMINI_API_KEY=...`, `GEMINI_MODEL=gemma-3-27b-it` or the newest Gemma listed there), then a paid model before launch.

## Tests

```bash
cd linkly/app
npm test          # unit tests (vitest)
npm run build && npx next start -p 3100 &
npm run e2e       # end-to-end tests (Playwright) against localhost:3100
# account + sync tests against the local database (see linkly/local):
E2E_CLOUD_URL=http://localhost:3000 npx playwright test e2e/cloud.spec.ts
```

## Environment variables (`linkly/app/.env.local` or Vercel)

| Name | Needed for | Notes |
|---|---|---|
| `AI_PROVIDER` | optional | `ollama`, `gemini` or `demo`. Unset: Gemini if `GEMINI_API_KEY` is set, else demo. |
| `OLLAMA_MODEL` | Local AI | Default `gemma4:e4b`. Any Ollama model works. |
| `OLLAMA_URL` | Local AI | Default `http://localhost:11434`. |
| `OLLAMA_TIMEOUT_MS` | optional | Default `600000` (10 min; slow CPUs need time). |
| `OLLAMA_NUM_CTX` | optional | Largest context window to request. Default `32768`. Lower it if your computer runs out of memory. |
| `GEMINI_API_KEY` | Real AI (tutor, extraction, handwriting) | From Google AI Studio. Use a paid tier before public launch (see decisions L2). |
| `GEMINI_MODEL` | optional | Default `gemini-flash-latest`. Gemma models (`gemma-…`) work too. |
| `NEXT_PUBLIC_SUPABASE_URL` | Accounts + sync + sharing | Supabase → Settings → API. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Accounts + sync + sharing | Publishable/anon key (public). Never use the service_role key here. |
| `CRON_SECRET` | Daily reminder emails | Any long random string. Also store it in the DB (below). |
| `RESEND_API_KEY` | Daily reminder emails | resend.com, with a verified sender domain. |
| `NUDGE_FROM`, `APP_URL` | Reminder emails | e.g. `Lin <lin@yourdomain>`, `https://linkly.vercel.app`. |

## One-time setup checklist

1. **Supabase (Jae org, project "Linkly")**: migrations in `supabase/migrations` apply automatically when merged to `main` (GitHub integration, directory `linkly`). Or paste the SQL into the SQL editor.
2. **Supabase Auth**:
   - Authentication → URL Configuration: set Site URL to the Vercel URL and add `https://<your-app>.vercel.app/**` and `http://localhost:3000/**` to Redirect URLs.
   - Authentication → Providers → Google: add a Google OAuth client ID/secret (Google Cloud Console → Credentials; authorized redirect URI = `https://<project-ref>.supabase.co/auth/v1/callback`).
3. **Vercel**: import `bachjae/projects` with Root Directory `linkly/app`; add the env vars above.
4. **Reminder emails (optional)**: in Supabase SQL editor run
   `insert into private.settings values ('cron_secret', '<same as CRON_SECRET>');`
