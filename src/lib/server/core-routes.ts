// Alles wat de site van SleepStore Core gebruikt, op één plek. core() neemt alleen een pad uit deze lijst aan, tests/core.test.ts
// kijkt of de plugin in deze repo ze heeft, en scripts/core-check.mts of de plugin op de winkel ze al heeft.
// :id is een nummer.

/** Zonder deze routes werkt inloggen, Mijn account, bestellen of betalen niet. */
export const CORE_ROUTES = [
  "GET /health",
  "POST /auth/login",
  "POST /auth/reset",
  "POST /auth/reset/confirm",
  "POST /auth/logout-all",
  "GET /auth/methods",
  "POST /auth/start",
  "POST /auth/verify",
  "POST /auth/order",
  "POST /auth/complete",
  "POST /register",
  "GET /me",
  "POST /me",
  "GET /me/orders",
  "GET /me/orders/:id",
  "GET /me/orders/:id/invoice",
  "POST /me/phone/start",
  "POST /me/phone/confirm",
  "POST /me/email/start",
  "POST /me/email/confirm",
  "POST /checkout/resolve",
  "POST /payment/view",
  "POST /payment/proof",
  "POST /payment/proof/remove",
  "GET /me/proofs/:id",
] as const;

/**
 * Zonder deze routes neemt de site geen bestellingen aan: geen koers, of een betaalscherm dat niets kan tonen. Ze horen bij de
 * modules Koersen en Betaalbewijs, die een medewerker in WordPress uit kan zetten. Alleen voor scripts/core-check.mts, dat zonder
 * sleutel kijkt; de site zelf vraagt GET /health, zie winkelmodules.ts.
 */
export const NODIG_VOOR_BESTELLEN = ["POST /checkout/resolve", "GET /rates", "POST /payment/view", "POST /payment/proof"] as const;

/** Van modules met een eigen schakelaar: staat de module uit, dan laat de site dat onderdeel weg. Behalve /rates: zie hierboven. */
export const MODULE_ROUTES = [
  "GET /rates",
  "GET /reviews",
  "GET /stock",
  "POST /stock-alert",
  "POST /search-log",
  "GET /me/points",
  "POST /me/points/redeem",
  "POST /payment/restore",
  "POST /reco-log",
] as const;

type Fill<P extends string> = P extends `${infer A}:id${infer B}` ? `${A}${number}${B}` : P;
type Route = (typeof CORE_ROUTES)[number] | (typeof MODULE_ROUTES)[number];
export type CoreMethod = "GET" | "POST";
export type CorePath<M extends CoreMethod> = Route extends infer R ? (R extends `${M} ${infer P}` ? Fill<P> : never) : never;

/** Welke van deze routes ontbreken in het overzicht dat WordPress op /wp-json/sleepstore/v1 geeft. */
export function missingRoutes(index: { routes?: Record<string, { methods?: string[] }> }, wanted: readonly string[]): string[] {
  const have = new Set(
    Object.entries(index.routes ?? {}).flatMap(([path, r]) => (r.methods ?? []).map((m) => `${m} ${path.replace(/^\/sleepstore\/v1/, "").replace(/\(\?P<\w+>[^)]*\)/g, ":id")}`)),
  );
  return wanted.filter((r) => !have.has(r));
}
