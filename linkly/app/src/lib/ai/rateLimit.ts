// Best-effort in-memory rate limit per IP (per server instance).
// Good enough for a free beta; swap for Vercel Firewall / Upstash later.
const buckets = new Map<string, { tokens: number; at: number }>();
const MAX_KEYS = 5000;

export function rateLimit(key: string, perMinute = 20, burst = 30): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: burst, at: now };
  b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 60_000) * perMinute);
  b.at = now;
  const ok = b.tokens >= 1;
  if (ok) b.tokens -= 1;
  buckets.delete(key); // re-insert so the Map's order stays "least recently seen first"
  buckets.set(key, b);
  if (buckets.size > MAX_KEYS) evictIdle(now);
  return ok;
}

/**
 * Forget clients idle long enough to have refilled (their next request starts full anyway), oldest first.
 * Clearing everything instead would hand every busy client a fresh allowance.
 */
function evictIdle(now: number) {
  for (const [k, v] of buckets) if (now - v.at > 10 * 60_000) buckets.delete(k);
  if (buckets.size <= MAX_KEYS) return;
  // Still too many: drop the least recently seen (the Map is kept in that order above).
  const extra = buckets.size - MAX_KEYS;
  let i = 0;
  for (const k of buckets.keys()) {
    if (i++ >= extra) break;
    buckets.delete(k);
  }
}
