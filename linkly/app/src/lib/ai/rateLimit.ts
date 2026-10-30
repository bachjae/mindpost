// Best-effort in-memory rate limit per IP (per server instance).
// Good enough for a free beta; swap for Vercel Firewall / Upstash later.
const buckets = new Map<string, { tokens: number; at: number }>();

export function rateLimit(key: string, perMinute = 20, burst = 30): boolean {
  const now = Date.now();
  const b = buckets.get(key) ?? { tokens: burst, at: now };
  b.tokens = Math.min(burst, b.tokens + ((now - b.at) / 60_000) * perMinute);
  b.at = now;
  if (b.tokens < 1) {
    buckets.set(key, b);
    return false;
  }
  b.tokens -= 1;
  buckets.set(key, b);
  if (buckets.size > 5000) buckets.clear();
  return true;
}
