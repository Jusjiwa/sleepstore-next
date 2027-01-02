// De modules van SleepStore Core voor de site: koersen, voorraad, recensies, voorraadbericht, zoeklogboek en spaarpunten.
// Openbare gegevens blijven even in de cache: koersen vijf minuten, recensies een uur, voorraad één minuut. Een module die uit staat of een winkel die niet
// antwoordt mag nooit een pagina breken: lezen geeft dan null en de pagina laat dat blok weg.
import "server-only";
import { cacheLife } from "next/cache";
import { z } from "zod";
import { parseRates, type Rates } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import { nietBewaren } from "./bewaren";
import { core, type CoreSession } from "./core";
import type { CorePath } from "./core-routes";

export const ratesFrom = (d: unknown): Rates | null => {
  const r = z.object({ srd: z.number(), eur: z.number() }).safeParse(d);
  return r.success ? parseRates(r.data.srd, r.data.eur) : null;
};

const review = z.object({
  id: z.number(),
  name: z.string(),
  text: z.string(),
  /** Vierkante foto van de klant, of null. Een oudere plugin of een vreemd adres telt als geen foto. */
  photo: z.url({ protocol: /^https$/ }).nullable().catch(null),
  source: z.enum(["google", "facebook", "overig"]),
  month: z.string(),
  featured: z.boolean(),
  products: z.array(z.number()),
  categories: z.array(z.string()),
});
export const reviewsSchema = z.object({ score: z.string(), count: z.number(), reviews: z.array(review) });

const stockRow = z.object({ id: z.number(), inStock: z.boolean(), low: z.boolean() });
export const stockSchema = z.object({ products: z.array(stockRow.extend({ variations: z.array(stockRow).optional() })) });

async function read<T>(path: CorePath<"GET">, parse: (d: unknown) => T | null | undefined): Promise<T> {
  const v = parse(await core<unknown>("GET", path));
  // Een fout gooien houdt een mislukt antwoord uit de cache, zie bewaren.ts.
  if (!v) throw new Error(`Onverwacht antwoord op ${path}`);
  return v;
}

async function cachedRates(): Promise<Rates | null> {
  "use cache";
  try {
    const v = await read("/rates", ratesFrom);
    cacheLife({ stale: 300, revalidate: 300, expire: 86_400 });
    return v;
  } catch (e) {
    return nietBewaren(e);
  }
}
async function cachedReviews() {
  "use cache";
  try {
    const v = await read("/reviews", (d) => reviewsSchema.safeParse(d).data);
    cacheLife({ stale: 300, revalidate: 3600, expire: 86_400 });
    return v;
  } catch (e) {
    return nietBewaren(e);
  }
}
async function cachedStock() {
  "use cache";
  try {
    const v = await read("/stock", (d) => stockSchema.safeParse(d).data);
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
    return v;
  } catch (e) {
    return nietBewaren(e);
  }
}
export const getShopRates = () => cachedRates().catch(() => null);
export const getReviews = () => cachedReviews().catch(() => null);
export const getStock = () => cachedStock().catch(() => null);

/** De koers van dit moment, zonder cache. Voor het plaatsen van een bestelling: null is dan geen bestelling. */
export const getRatesNow = () => read("/rates", ratesFrom).catch(() => null);

export const stockAlertSchema = z.object({
  productId: z.number().int().positive(),
  variationId: z.number().int().nonnegative().default(0),
  /** Mobiel nummer, elke schrijfwijze. Een vast nummer kan geen WhatsApp bericht krijgen. */
  phone: z.string().max(40).refine((v) => normalizePhone(v)?.whatsapp === true),
  consent: z.literal(true),
});
export const addStockAlert = (input: z.infer<typeof stockAlertSchema>, ip: string) => core<{ ok: true }>("POST", "/stock-alert", { body: { ...input, ip } });

export const searchLogSchema = z.object({ term: z.string().min(2).max(60), results: z.number().int().nonnegative(), clicked: z.boolean().default(false) });
export const logSearch = (input: z.infer<typeof searchLogSchema>) => core<{ ok: true }>("POST", "/search-log", { body: input });

// Zelfde grenzen als SleepStore Core: een regel die niet klopt laat daar de hele bundel vallen.
const productId = z.number().int().positive();
export const recoLogSchema = z.object({
  events: z.array(z.object({ type: z.enum(["shown", "added"]), place: z.enum(["cart", "product", "checkout"]), from: productId, to: productId })).min(1).max(20),
});
export const logRecommendations = (input: z.infer<typeof recoLogSchema>) => core<{ ok: true }>("POST", "/reco-log", { body: input });

export interface PointsBalance {
  total: number;
  available: number;
  pending: number;
  nextAt: number;
  expiresAt: number;
  /** cost punten zijn value dollar waard: 100 punten is 5 dollar. */
  cost: number;
  value: number;
  /** Te gebruiken bij een bestelling op de site, in stappen van cost. */
  usable: number;
}
export interface PointsCoupon {
  code: string;
  amount: number;
  used: boolean;
  /** Seconden; 0 als hij niet is gebruikt. Vanaf Core 0.12.0. */
  usedAt?: number;
  expires: number;
  status: "open" | "used" | "expired";
}
export interface PointsOverview extends PointsBalance {
  /** Zoveel staat het saldo onder nul; total is dan 0 (getMyPoints). Nieuwe punten vullen dit eerst aan. */
  deficit?: number;
  coupons: PointsCoupon[];
  history: { type: "earned" | "correction" | "redeemed" | "spent" | "returned" | "expired" | "manual"; points: number; order: string; date: number; availableAt: number }[];
}
const who = (s: CoreSession) => ({ customer: s.customerId, v: s.sessionVersion });
export const getPoints = (s: CoreSession) => core<PointsOverview>("GET", "/me/points", { query: who(s) });
/** key: één keer maken per druk op de knop en bij opnieuw proberen hergebruiken; dan komt altijd dezelfde code terug. */
export const redeemPoints = (s: CoreSession, key: string) => core<PointsBalance & PointsCoupon>("POST", "/me/points/redeem", { query: who(s), body: { key } });
