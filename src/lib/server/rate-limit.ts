// Eenvoudige fixed-window limiter per sleutel (IP).
// ponytail: geheugen per serverless instance, dus geen harde globale limiet; upgrade = Vercel Firewall rate limit regel op /api/checkout.
const windows = new Map<string, { start: number; count: number }>();

export function rateLimit(key: string, limit = 20, windowMs = 10 * 60_000, now = Date.now()): boolean {
  if (windows.size > 5000) windows.clear();
  const w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    windows.set(key, { start: now, count: 1 });
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}
