# Linkly

Study by connecting ideas: build concept maps from your notes, then Lin the owl questions every link.

- Spec: [`docs/spec.md`](docs/spec.md)
- Decisions (legal + tech): [`docs/decisions.md`](docs/decisions.md)
- Brand: [`docs/brand/`](docs/brand/)
- App: [`app/`](app/) (Next.js 16)
- Database: [`supabase/migrations/`](supabase/migrations/)

## Run locally

```bash
cd linkly/app
npm install
npm run dev
```

Open http://localhost:3000. Without any keys the app runs in **demo AI mode** with on-device storage.

## Tests

```bash
cd linkly/app
npm test          # unit tests (vitest)
npm run build && npx next start -p 3100 &
npm run e2e       # end-to-end tests (Playwright) against localhost:3100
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
