// Build the pages for the Android app: a static export (no server) that calls the live site's API.
// Usage: node scripts/build-mobile.mjs [apiBase]   (default: the production site)
// Output: ../mobile/www (Capacitor's webDir).
import { execSync } from "node:child_process";
import { cpSync, existsSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const apiBase = process.argv[2] || process.env.LINKLY_API_BASE || "https://linkly-weld-nine.vercel.app";
// Server-only parts can't be in a static export; they stay on the website.
// The export build also writes to .next, which would replace a website build: keep that aside too.
// So is the cloud-test build (.next-cloud, see README): its route types point at the API routes moved aside
// above, and tsconfig includes them, so the type check would fail.
const stash = [
  ["src/app/api", ".mobile-stash/api"],
  [".next", ".mobile-stash/next-web"],
  [".next-cloud", ".mobile-stash/next-cloud"],
];

for (const [from, to] of stash) {
  rmSync(join(app, to), { recursive: true, force: true });
  if (existsSync(join(app, from))) {
    execSync(`mkdir -p "${dirname(join(app, to))}"`);
    renameSync(join(app, from), join(app, to));
  }
}
try {
  execSync("npx next build", {
    cwd: app,
    stdio: "inherit",
    env: {
      ...process.env,
      LINKLY_EXPORT: "1",
      NEXT_DIST_DIR: ".next-mobile",
      NEXT_PUBLIC_APP_BUILD: "1",
      NEXT_PUBLIC_API_BASE: apiBase,
      // The app runs in guest mode (notebooks saved on the phone); sign-in stays on the website.
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
    },
  });
} finally {
  for (const [from, to] of stash) {
    if (!existsSync(join(app, to))) continue;
    rmSync(join(app, from), { recursive: true, force: true });
    renameSync(join(app, to), join(app, from));
  }
  rmSync(join(app, ".mobile-stash"), { recursive: true, force: true });
}

const www = join(app, "..", "mobile", "www");
rmSync(www, { recursive: true, force: true });
// Next writes a static export to the dist folder (older versions: out/).
const built = existsSync(join(app, ".next-mobile", "index.html")) ? join(app, ".next-mobile") : join(app, "out");
cpSync(built, www, { recursive: true });
console.log(`Pages for the app are in ${www} (API: ${apiBase})`);
