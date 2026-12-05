# Linkly

Bring in whatever you have (a lecture recording, rough notes, slides, a photo, a flashcard deck, or just the name
of a topic). Linkly writes clear study notes from it, then quizzes you on them until they stick.

- **Add** (one box takes anything): paste or type, record a lecture, or add a file (PDF, PowerPoint, Word, text),
  a recording (MP3, M4A, WAV, video) or a photo. Linkly works out what it was given (notes, a recording written
  down, a topic to learn, a flashcard export) and says so; you can overrule it.
- **Notes**: the study guide written from the source (`lib/studyGuide.ts`): an overview, sections with the key
  terms marked, a key-terms list and check-yourself questions. A lecture transcript is cleaned up (filler,
  mis-heard words, class logistics); terse notes are written out. Long sources are written up a part at a time,
  the notes are checked against the source and anything left out is written up too. What came in is kept
  underneath. The notebook opens as soon as the notes are written; flashcards, quiz questions and diagrams are
  made in the background (`lib/enrich.ts`).
- **Practice** (a main tab): full-screen cards, one at a time. Multiple-choice questions and "type the term"
  questions are marked on the spot with no AI call (`lib/pop.ts`, small typos forgiven); flashcards are flipped
  and swiped. Spaced repetition (FSRS) picks the order: due, new, then weakest. Every answer earns XP, runs of
  right answers earn more, and levels, the daily goal ring and the streak show progress.
- **Pop quiz**: every few minutes a question from your notes pops up while you use the app; choose or type the
  answer. How often is a setting.
- **Match**: pair terms with their meanings against the clock.
- **Deeper modes** on each notebook's Practice tab: explain a topic back and get the gaps, a timed practice exam,
  and written answers marked by the AI.
- **Diagrams**: every idea gets a line drawing and its explanation, every arrow its reason. Each topic is drawn as steps, a cycle, cause and effect, a tree of parts,
  a comparison, a timeline, a trend grid or a balance. Built instantly from the connections, redrawn by the AI,
  and you can ask for another form ("Draw as"). The AI's drawing is checked against the topic's own connections
  (missing arrows are filled in, a template with nothing to show is never kept) and is redrawn when the ideas change.
  When a picture of the real thing teaches a topic better than a template, the AI says so and draws one itself:
  ready-made drawings plus its own freehand outlines.
- **Flashcards**: written by the AI from your notes (topic sets and notes alike), as their own step so every answer is
  in the notes; "More cards from notes" on the Study tab adds new ones without repeating.
- **Study** has three modes, all under one tab:
  1. **Review**: one recall question at a time, marked, with the answer shown; spaced by FSRS. Misses come back once more in the same sitting.
  2. **Explain it back**: teach a topic from memory (typed or spoken) and get the list of what you left out or got wrong.
  3. **Practice exam**: a timed paper (multiple choice + written) marked at the end, with weak topics.
- **Feed** (a main tab): full-screen cards like a short-video feed. Swipe up for the next card; flashcards are graded
  Tinder-style (tap to flip, swipe right = knew it, left = again, sparkle = too easy). Cards are made from the notebooks with no
  AI call: flip cards, true/false, "which idea is this?", myth or fact, and quotes from the notes. Spaced repetition picks
  the order (due, new, then weakest); a "nice run" card every 10 gives an easy place to stop. Keys: space, ← →, ↓.
- **Talk**: ask the tutor about your notes by typing or in a hands-free voice conversation (it listens, answers aloud, listens again).
- **Notes**: the source text, key points, and "add by talking": dictated notes are drawn as new topics.
- **Voice**: dictation runs on the device, nothing uploaded (approach borrowed from OpenWhispr). A voice detector (Silero VAD,
  `@ricky0123/vad-web`) finds where each sentence ends; a speech model in a web worker (transformers.js) writes it down;
  the text is tidied (fillers, repeats, capitals) and misheard terms are snapped to the notebook's own words.
  Models, picked per device or in Settings: **Fast** Moonshine base (~125 MB, phones), **Accurate** Whisper small.en
  (~250 MB, laptops), **Best** Whisper large-v3-turbo (~565–760 MB, needs WebGPU; opt-in and experimental — not yet tried on a real graphics chip). On a noisy, quiet test recording the
  old Whisper base setup got 21% of words wrong; Fast 11.5%, Accurate 4.4%. COOP/COEP headers enable multi-threaded WASM.
  Falls back to the browser's speech recognition.
- **Reading aloud**: tutor replies and lesson walkthroughs are read by Kokoro-82M (Apache-2.0, `kokoro-js`) on the device:
  fp16 on the CPU (163 MB) or fp32 on WebGPU (326 MB), one sentence at a time with the next prepared while one plays.
  Four voices in Settings, with samples. Phones default to the device's own voices (Kokoro is slow on phone CPUs);
  the device voice also reads while Kokoro downloads the first time. (fish-speech was considered: its models are
  11–41 GB and need a GPU server, so it doesn't fit an in-browser app.)

- Spec: [`docs/spec.md`](docs/spec.md)
- Decisions (legal + tech): [`docs/decisions.md`](docs/decisions.md)
- Brand: [`docs/brand/`](docs/brand/)
- App: [`app/`](app/) (Next.js 16)
- Android: [`mobile/`](mobile/) (Capacitor shell around the site; build with `npm run apk`)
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

No AI key is needed: with no AI connected, notes are tidied rather than rewritten and questions come from the definitions in them (see *Which AI writes the notes*).

## Which AI writes the notes

Three free choices, best first. The app works with none of them too, but then notes are only tidied, not rewritten.

1. **Google Gemini with your own key** (*Settings → Best notes: Google Gemini*). Get a free key at
   https://aistudio.google.com/apikey and paste it in. The key stays on the device and requests go straight from
   the device to Google (`lib/ai/key.ts`, `lib/ai/gemini-core.ts`), so it also works in the Android app. With a
   key, recordings are written down by Gemini as well (`lib/ai/gemini-audio.ts`). On Google's free tier, Google
   may use what is sent to improve its products.
2. **A model on the device** (below): private, works offline once downloaded, but small models write plainer
   notes and take longer.
3. **A server model**: `GEMINI_API_KEY` or Ollama in the environment (further below).

Every model goes through one runner (`lib/ai/pipeline.ts`): the same instructions, JSON repair, checks and
second tries. Notes are asked for as plain Markdown, not JSON (long text inside JSON breaks small models).

To see what a model really writes, run the prompts on it through Ollama and read the results in `app/eval-out/`:

```bash
cd linkly/app
OLLAMA_MODEL=qwen3:1.7b npx vitest run --config vitest.eval.config.mts   # EVAL=notes,quiz,cards  EVAL_SOURCE=lecture,rough,tidy
```

## Free AI on the device (Gemma 4 or Qwen 3), no key, no server

*Settings → Free AI on this device*: pick **Gemma 4 Standard** (3.4 GB, laptops), **Gemma 4 Lite** (2.6 GB, newer
phones), **Qwen 3 Small** (1.4 GB) or **Qwen 3 Tiny** (0.6–0.9 GB). Graphics chips without 16-bit maths only get the
models whose files fit in a browser: Qwen 3 Small's other build is a single 2.15 GB file, more than a browser can hold
in one piece (the download finished, then failed), so those devices get Qwen 3 Tiny instead. The model downloads once from Hugging Face, stays in the
browser's storage, and runs on the device's graphics chip (WebGPU) through transformers.js (`public/ai-worker.js`).
Every AI feature then runs on the device and notes never leave it; the website needs no AI key at all.
Needs WebGPU: recent Chrome/Edge, Safari 26+, or the Android app on a newer phone.

Talk on these small models uses its own short prompts (`src/lib/ai/local/chat.ts`): it judges the answer first
(right / wrong / missing), then builds the reply from that, with the rules (never reveal early, what counts as an
attempt) enforced in code. Tested on Qwen 3 1.7B: it credits the right part, explains a wrong one, gives a
fill-the-gap hint for "idk", and recognises a full answer.

## Free local AI (Ollama + Gemma), no account needed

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
| `NUDGE_FROM`, `APP_URL` | Reminder emails | e.g. `Linkly <study@yourdomain>`, `https://linkly.vercel.app`. |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Scroll guard push reminders | Make a pair once: `npx web-push generate-vapid-keys`. The public key is public; keep the private key secret. |
| `VAPID_SUBJECT` | optional | Contact for push services, e.g. `mailto:you@yourdomain`. |

## Scroll guard and study sets from a topic

- **Study set from a topic** (*New notebook → Just a topic*): type a topic or question with no notes. The AI writes study
  notes and flashcards; the notes become diagrams as usual, and the flashcards are swiped in the Feed (spaced repetition),
  with a Flashcards section on the notebook's Study tab.
- **Scroll guard** (*Settings*): pick distracting apps (TikTok, YouTube, Instagram…).
  1. *Reminders at scroll time*: push notifications at the times you pick, only when reviews or new links are waiting.
     On iPhone they need Linkly added to the Home Screen (iOS 16.4+). Needs the VAPID keys above, `CRON_SECRET`, and the
     database schedule below.
  2. *Catch me when I open them*: a website can't see other apps, so Settings shows a one-time setup in the phone's own
     automation app (iOS Shortcuts "App is opened", Samsung Modes and Routines "App opened") that opens `/nudge`.
  In the **Android app** this is automatic instead: the app itself notices the apps opening (usage access), so there is
  no phone automation to set up. See [`mobile/README.md`](mobile/README.md#scroll-guard-native).

- **Earn your scroll time** (*Settings → Scrolling*, off by default): the distracting apps stay locked each day until
  the daily answers are done (default 10; it opens early on days with less to review). Each finished study set then
  earns minutes for them, more for a better score: 90%+ earns 8 min, 70 to 89% earns 5, 50 to 69% earns 3, and under
  50% takes 2 back (the per-set minutes, the daily answers and the penalty are settings). A set is 10 answers; shorter
  ones earn their share, from 5 up. The bank holds at most 60 minutes, never goes below zero and resets at midnight.
  One 5-minute emergency pass a day. Studying itself is never locked. Rules live in `app/src/lib/earn.ts`.
  The **Android app** enforces it (the native guard counts time in the apps and brings Mindpost back at zero). A website
  and iPhone can't lock other apps, so there the lock and the minutes show on `/nudge`, which the phone automation opens.

## Android app

The Android app bundles the whole app (no website redirect) and is released on GitHub: push a tag like `v1.0.0` and
the *Linkly Android release* workflow publishes `Linkly-v1.0.0.apk`. Details in [`mobile/README.md`](mobile/README.md).

## One-time setup checklist

1. **Supabase (Jae org, project "Linkly")**: migrations in `supabase/migrations` apply automatically when merged to `main` (GitHub integration, directory `linkly`). Or paste the SQL into the SQL editor.
2. **Supabase Auth**:
   - Authentication → URL Configuration: set Site URL to the Vercel URL and add `https://<your-app>.vercel.app/**` and `http://localhost:3000/**` to Redirect URLs.
   - Authentication → Providers → Google: add a Google OAuth client ID/secret (Google Cloud Console → Credentials; authorized redirect URI = `https://<project-ref>.supabase.co/auth/v1/callback`).
3. **Vercel**: import `bachjae/projects` with Root Directory `linkly/app`; add the env vars above.
4. **Reminder emails (optional)**: in Supabase SQL editor run
   `insert into private.settings values ('cron_secret', '<same as CRON_SECRET>');`
5. **Scroll guard push reminders (optional)**: add the VAPID env vars in Vercel, then in the Supabase SQL editor run
   `insert into private.settings values ('app_url', 'https://<your-app>.vercel.app');` (plus `cron_secret` from step 4).
   The migration schedules `pg_cron` to call `/api/cron/push` every 10 minutes (Vercel's free plan only allows daily crons).
   Check it ran: `select * from cron.job_run_details order by start_time desc limit 5;`
