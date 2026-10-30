# Linkly

Study by connecting ideas: build concept maps from your notes, then Lin the owl questions every link.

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

No AI key is needed: the app runs in **demo AI mode**. Add `GEMINI_API_KEY=...` to `linkly/app/.env.local` for the real tutor.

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
| `GEMINI_API_KEY` | Real AI (tutor, extraction, handwriting) | From Google AI Studio. Use a paid tier before public launch (see decisions L2). |
| `GEMINI_MODEL` | optional | Default `gemini-flash-latest`. |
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
