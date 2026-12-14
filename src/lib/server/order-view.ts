// Betaalpagina: veilige ordersamenvatting zonder naam, e-mail, telefoon of adres.
import { timingSafeEqual } from "node:crypto";
import { SITE } from "@/config/site";
import type { OrderSummary } from "@/lib/checkout-schema";
import { RATES, allCurrencies, parseRates, parseUsdToCents } from "@/lib/money";
import { getEnv, wooConfigured, type ServerEnv } from "./env";
import { createWooClient, getMeta, type WooClient, type WooOrder } from "./woo";

const toCents = (...values: (string | undefined)[]) => Math.round(values.reduce((s, v) => s + (Number(v) || 0), 0) * 100);

export function summaryFromWooOrder(order: WooOrder): OrderSummary | null {
  const totalCents = parseUsdToCents(order.total);
  if (totalCents === null || order.currency !== "USD") return null;
  const { srd, eur } = allCurrencies(totalCents, parseRates(getMeta(order, "_ssh_rate_srd"), getMeta(order, "_ssh_rate_eur")) ?? RATES);
  return {
    mode: "live",
    orderNumber: String(order.number || order.id),
    createdAt: order.date_created_gmt ? `${order.date_created_gmt}Z` : undefined,
    lines: order.line_items.map((i) => ({ name: i.name, qty: i.quantity, lineTotalCents: toCents(i.total, i.total_tax) })),
    fulfilment: getMeta(order, "_ssh_fulfilment") === "delivery" ? "delivery" : "pickup",
    shippingCents: toCents(order.shipping_total, order.shipping_tax),
    totalCents,
    srd,
    eur,
    paid: order.status === "processing" || order.status === "completed",
  };
}

function keysMatch(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Voor /bestelling/[id]?key=... Null in demo, bij een verkeerde sleutel, een order van elders of een fout. */
export async function getOrderSummary(id: string, key: string, deps: { env?: ServerEnv; woo?: WooClient } = {}): Promise<OrderSummary | null> {
  const env = deps.env ?? getEnv();
  if (env.demoMode || !/^\d{1,12}$/.test(id) || !/^wc_order_[A-Za-z0-9]{4,40}$/.test(key)) return null;
  if (!deps.woo && !wooConfigured(env)) return null;
  try {
    const order = await (deps.woo ?? createWooClient(env)).getOrder(Number(id));
    if (!order || !keysMatch(order.order_key ?? "", key) || getMeta(order, "_ssh_source") !== SITE.orderSource) return null;
    if (["cancelled", "failed", "refunded", "trash"].includes(order.status)) return null;
    return summaryFromWooOrder(order);
  } catch {
    return null;
  }
}
