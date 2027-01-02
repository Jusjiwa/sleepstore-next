// Samenvatting voor het antwoord direct na het bestellen, zonder naam, e-mail, telefoon of adres.
import type { OrderSummary } from "@/lib/checkout-schema";
import { RATES, allCurrencies, parseRates, parseUsdToCents } from "@/lib/money";
import { getPaymentView } from "./payment";
import { getMeta, type WooOrder } from "./woo";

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

/**
 * VERVALLEN, alleen nog voor de oude pagina /bestelling/[id]. Gebruik getPaymentPage uit payment.ts: die kent alle toestanden.
 * Null bij alles wat het oude scherm niet kan tonen, zodat het nooit bankgegevens laat zien bij een bestelling die niet betaald mag worden.
 */
export async function getOrderSummary(id: string, key: string): Promise<OrderSummary | null> {
  const v = await getPaymentView({ order: Number(id), key }).catch(() => null);
  if (!v || (v.state !== "open" && v.state !== "paid") || v.amounts.srd === null || v.amounts.eur === null) return null;
  return {
    mode: v.mode,
    orderNumber: v.mode === "demo" ? null : v.number,
    lines: v.lines.map((l) => ({ name: l.name, qty: l.qty, lineTotalCents: l.totalCents })),
    fulfilment: v.fulfilment,
    shippingCents: v.shippingCents,
    totalCents: v.amounts.usdCents,
    srd: v.amounts.srd,
    eur: v.amounts.eur,
    paid: v.state === "paid",
  };
}
