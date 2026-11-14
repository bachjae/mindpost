#!/usr/bin/env bash
# Run Linkly locally with a local Supabase database.
# Needs: Node 20+, Docker (running). Usage: ./linkly/scripts/dev-local.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOCAL="$ROOT/local"
APP="$ROOT/app"
ENV_FILE="$APP/.env.local"

if ! docker info >/dev/null 2>&1; then
  echo "Docker isn't running. Start Docker Desktop, then run this again." >&2
  exit 1
fi

echo "▸ Starting local database (first run downloads ~1 GB of Docker images)…"
cd "$LOCAL"
npx -y supabase@latest start -x imgproxy,vector,logflare,supavisor >/dev/null

STATUS="$(npx -y supabase@latest status -o env)"
get() { echo "$STATUS" | grep -E "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }
API_URL="$(get API_URL)"
ANON_KEY="$(get ANON_KEY)"

# Write the Supabase values, keeping any other lines (like GEMINI_API_KEY).
touch "$ENV_FILE"
grep -vE '^NEXT_PUBLIC_SUPABASE_(URL|ANON_KEY)=' "$ENV_FILE" > "$ENV_FILE.tmp" || true
{
  cat "$ENV_FILE.tmp"
  echo "NEXT_PUBLIC_SUPABASE_URL=$API_URL"
  echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY"
} > "$ENV_FILE"
rm -f "$ENV_FILE.tmp"

# Push keys for scroll-guard reminders (made once, kept in .env.local).
if ! grep -q '^VAPID_PRIVATE_KEY=' "$ENV_FILE"; then
  KEYS="$(npx -y web-push@3.6.7 generate-vapid-keys --json)"
  {
    echo "NEXT_PUBLIC_VAPID_PUBLIC_KEY=$(echo "$KEYS" | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).publicKey)')"
    echo "VAPID_PRIVATE_KEY=$(echo "$KEYS" | node -e 'process.stdout.write(JSON.parse(require("fs").readFileSync(0,"utf8")).privateKey)')"
  } >> "$ENV_FILE"
fi

echo "▸ Local database ready"
echo "    Studio (tables):        http://localhost:54323"
echo "    Mailpit (sign-in mail): http://localhost:54324"

cd "$APP"
[ -d node_modules ] || npm install
echo "▸ Starting Linkly at http://localhost:3000"
if ! grep -q '^GEMINI_API_KEY=' "$ENV_FILE"; then
  echo "    (Demo AI mode. Add GEMINI_API_KEY=… to linkly/app/.env.local for real AI.)"
fi
exec npm run dev
