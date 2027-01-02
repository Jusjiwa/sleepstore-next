// Eenvoudige fixed-window limiter per sleutel (IP, bestelling, mailadres).
// ponytail: geheugen per serverless instance, dus geen harde globale limiet; upgrade = Vercel Firewall rate limit regel op /api/checkout.
type Window = { start: number; count: number; windowMs: number };
const windows = new Map<string, Window>();
const MAX_KEYS = 5000;

/** Oude tellers weg, en als het dan nog vol is de oudste helft. Nooit alles: dan zet een robot met veel sleutels elke teller op nul. */
function prune(now: number) {
  for (const [k, w] of windows) if (now - w.start >= w.windowMs) windows.delete(k);
  if (windows.size > MAX_KEYS) for (const k of [...windows.keys()].slice(0, MAX_KEYS / 2)) windows.delete(k);
}

/** Telt deze keer mee. false: te vaak. */
export function rateLimit(key: string, limit = 20, windowMs = 10 * 60_000, now = Date.now()): boolean {
  if (windows.size > MAX_KEYS) prune(now);
  const w = windows.get(key);
  if (!w || now - w.start >= w.windowMs) {
    windows.set(key, { start: now, count: 1, windowMs });
    return true;
  }
  w.count += 1;
  return w.count <= limit;
}

/** Hoe vaak deze sleutel al telde, zonder mee te tellen. */
export function counted(key: string, now = Date.now()): number {
  const w = windows.get(key);
  return w && now - w.start < w.windowMs ? w.count : 0;
}
