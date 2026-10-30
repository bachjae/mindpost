# Local database (for testing)

A local Supabase stack (Postgres + Auth + REST) in Docker, using the same
migrations as the cloud project (`../supabase/migrations`, symlinked).
This folder is separate from the cloud project's GitHub integration on purpose.

Easiest: run `../scripts/dev-local.sh` from anywhere. It starts this database,
writes `../app/.env.local`, and starts the app at http://localhost:3000.

Manual:

```bash
cd linkly/local
npx supabase start          # needs Docker running
npx supabase status         # shows API URL, anon key, Studio, Mailpit
npx supabase db reset       # wipe and re-apply migrations
npx supabase stop
```

- Studio (browse tables): http://localhost:54323
- Mailpit (sign-in link emails land here): http://localhost:54324
