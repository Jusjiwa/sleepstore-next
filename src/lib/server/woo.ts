// Minimale WooCommerce REST v3 client. Basic auth via de Authorization header over HTTPS (nooit keys in de URL).
// Logt nooit geheimen of klantgegevens; fouten bevatten alleen een korte code.
import { createHmac, timingSafeEqual } from "node:crypto";
import { parseUsdToCents } from "@/lib/money";
import type { ServerEnv } from "./env";

/** SleepStore Core hield de bestelling tegen: geen punten genoeg (ssc_points), of een ander verzoek was eerder (ssc_duplicate). */
export class WooRefused extends Error {
  constructor(public code: string, public data: Record<string, unknown>) {
    super(code);
  }
}

export interface WooMeta {
  key: string;
  value: unknown;
}
export interface WooLineItem {
  product_id: number;
  variation_id: number;
  quantity: number;
  name: string;
  price: number;
  total: string;
  total_tax: string;
}
export interface WooOrder {
  id: number;
  number: string;
  order_key: string;
  status: string;
  /** Aanmaakmoment in UTC, zonder tijdzone-aanduiding (WooCommerce formaat: 2026-11-16T12:00:00). */
  date_created_gmt?: string;
  currency: string;
  total: string;
  shipping_total: string;
  shipping_tax: string;
  date_paid_gmt: string | null;
  billing: { email?: string; phone?: string };
  line_items: WooLineItem[];
  meta_data: WooMeta[];
}
export interface WooStockItem {
  status?: string;
  price: string;
  stock_status: string;
  stock_quantity: number | null;
  /** "parent": de voorraad hoort bij het product en geldt voor alle varianten samen. */
  manage_stock: boolean | "parent";
  backorders_allowed?: boolean;
  purchasable: boolean;
}
export interface WooShippingMethod {
  methodId: string;
  instanceId: number;
  title: string;
  enabled: boolean;
  /** Het tarief zoals het in WooCommerce staat, zonder BTW. Dit bedrag gaat mee in de order (shipping_lines). */
  costCents: number | null;
  /** Wat de klant betaalt: het tarief plus de BTW die WooCommerce erbovenop rekent. Null als dat niet vaststaat. */
  totalCents: number | null;
}

/** Ruim: bij drukte is WooCommerce hier traag, en afkappen laat een bestelling half achter. Past in maxDuration van /api/checkout. */
const CREATE_TIMEOUT_MS = 25_000;
/** Deze stap verstuurt ook de mails. */
const UPDATE_TIMEOUT_MS = 20_000;

export const getMeta = (order: { meta_data?: WooMeta[] }, key: string): string | undefined => {
  const m = order.meta_data?.find((x) => x.key === key);
  return m == null || m.value == null ? undefined : String(m.value);
};

export function createWooClient(env: ServerEnv, fetchImpl: typeof fetch = fetch) {
  const base = `${env.woo.url}/wp-json/wc/v3`;
  const auth = `Basic ${Buffer.from(`${env.woo.key}:${env.woo.secret}`).toString("base64")}`;

  async function call<T>(method: string, path: string, body?: unknown, allow404 = false, timeoutMs = 8000): Promise<T | null> {
    if (!/^https:\/\//.test(env.woo.url) || !env.woo.key || !env.woo.secret) throw new Error("woo_not_configured");
    if (env.demoMode && method !== "GET") throw new Error("woo_demo"); // de demo schrijft nooit, ook niet met sleutels
    let res: Response;
    try {
      res = await fetchImpl(base + path, {
        method,
        headers: { Authorization: auth, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
    } catch {
      throw new Error("woo_network_or_timeout");
    }
    if (allow404 && res.status === 404) return null;
    if (!res.ok) {
      const e = (await res.json().catch(() => null)) as { code?: unknown; data?: Record<string, unknown> } | null;
      if (typeof e?.code === "string" && /^ssc_\w{1,40}$/.test(e.code)) throw new WooRefused(e.code, e.data ?? {});
      throw new Error(`woo_http_${res.status}`);
    }
    try {
      return (await res.json()) as T;
    } catch {
      throw new Error("woo_bad_json");
    }
  }

  /**
   * BTW op bezorgen als percentage maal 10.000 (10% = 100000), of null als het niet vast te stellen is.
   * ponytail: alleen het standaardtarief op landniveau (Suriname of alle landen), niet samengesteld. Staat er iets
   * anders ingesteld (samengesteld tarief, per district of postcode), dan komt hier null uit en is bezorgen niet te
   * bestellen; de controle van het ordertotaal na het aanmaken vangt de rest op. Uitbreiden als de winkel dat nodig heeft.
   */
  async function shippingTaxRate(): Promise<number | null> {
    const calc = await call<{ value?: string }>("GET", "/settings/general/woocommerce_calc_taxes");
    if (calc?.value !== "yes") return 0;
    type Rate = { country: string; state: string; postcodes?: string[]; cities?: string[]; rate: string; priority: number; compound: boolean; shipping: boolean; class: string; order: number };
    const rates = ((await call<Rate[]>("GET", "/taxes?per_page=100")) ?? []).filter((r) => r.shipping && r.class === "standard" && (r.country === "" || r.country === "SR"));
    if (rates.some((r) => r.compound || r.state || r.postcodes?.length || r.cities?.length)) return null;
    // Per prioriteit geldt één tarief: het meest specifieke (Suriname boven "alle landen"), daarna de volgorde in de lijst.
    const perPriority = new Map<number, Rate>();
    for (const r of [...rates].sort((a, b) => Number(b.country === "SR") - Number(a.country === "SR") || a.order - b.order)) {
      if (!perPriority.has(r.priority)) perPriority.set(r.priority, r);
    }
    let total = 0;
    for (const r of perPriority.values()) {
      const pct = Number(r.rate);
      if (!Number.isFinite(pct) || pct < 0) return null;
      total += Math.round(pct * 10_000);
    }
    return total;
  }

  /** Aantal decimalen waarop de winkel bedragen in orders afrondt: 0, 1 of 2. */
  async function priceDecimals(): Promise<number> {
    const value = Number((await call<{ value?: string }>("GET", "/settings/general/woocommerce_price_num_decimals"))?.value);
    return value === 0 || value === 1 ? value : 2;
  }

  return {
    getStockItem(productId: number, variationId?: number) {
      const path = variationId ? `/products/${productId}/variations/${variationId}` : `/products/${productId}`;
      return call<WooStockItem>("GET", path) as Promise<WooStockItem>;
    },
    async getShippingMethod(zoneId: string, instanceId: string): Promise<WooShippingMethod> {
      const m = (await call<{ instance_id: number; title: string; method_id: string; enabled: boolean; settings?: { cost?: { value?: string }; tax_status?: { value?: string } } }>(
        "GET",
        `/shipping/zones/${encodeURIComponent(zoneId)}/methods/${encodeURIComponent(instanceId)}`,
      ))!;
      const costCents = parseUsdToCents(m.settings?.cost?.value);
      // WooCommerce rekent een bezorgtarief altijd zonder BTW en telt de BTW er in de order bij op ($9 wordt $9,90).
      // Staat de winkel op hele dollars, dan rondt WooCommerce tarief en BTW daarna elk apart af ($9 wordt $9 + $1 = $10).
      // De klant moet vooraf het bedrag zien dat WooCommerce straks rekent, anders wijkt het ordertotaal af.
      let totalCents: number | null = null;
      if (costCents !== null) {
        const [rate, decimals] = await Promise.all([m.settings?.tax_status?.value === "none" ? 0 : shippingTaxRate(), priceDecimals()]);
        const step = 10 ** (2 - decimals);
        const round = (cents: number) => Math.floor(cents / step + 0.5) * step;
        if (rate !== null) totalCents = round(costCents) + round(Math.floor((costCents * rate + 500_000) / 1_000_000));
      }
      return { methodId: m.method_id, instanceId: m.instance_id, title: m.title, enabled: m.enabled, costCents, totalCents };
    },
    async listPaidCandidates(days = 14) {
      const after = new Date(Date.now() - days * 86_400_000).toISOString();
      const all: WooOrder[] = [];
      // Begrensd op 10 pagina's (1.000 orders) per run; de volgende dagelijkse run pakt de rest.
      for (let page = 1; page <= 10; page++) {
        const q = new URLSearchParams({ status: "processing,completed", after, per_page: "100", page: String(page) });
        const batch = (await call<WooOrder[]>("GET", `/orders?${q}`)) ?? [];
        all.push(...batch);
        if (batch.length < 100) break;
      }
      return all;
    },
    createOrder: (payload: Record<string, unknown>) => call<WooOrder>("POST", "/orders", payload, false, CREATE_TIMEOUT_MS) as Promise<WooOrder>,
    updateOrder: (id: number, patch: Record<string, unknown>) => call<WooOrder>("PUT", `/orders/${id}`, patch, false, UPDATE_TIMEOUT_MS) as Promise<WooOrder>,
    getOrder: (id: number) => call<WooOrder>("GET", `/orders/${id}`, undefined, true),
  };
}
export type WooClient = ReturnType<typeof createWooClient>;

/** X-WC-Webhook-Signature = base64(HMAC-SHA256(rawBody, secret)). Constant-time vergelijking. */
export function verifyWooSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody, "utf8").digest("base64"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
