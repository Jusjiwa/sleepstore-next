// Samenvatting voor het antwoord direct na het bestellen, zonder naam, e-mail, telefoon of adres.
import type { OrderSummary } from "@/lib/checkout-schema";
import { allCurrencies, parseRates, parseUsdToCents, type Rates } from "@/lib/money";
import { getMeta, type WooOrder } from "./woo";

const toCents = (...values: (string | undefined)[]) => Math.round(values.reduce((s, v) => s + (Number(v) || 0), 0) * 100);

/** rates: de koers van nu, voor een bestelling waar Core er geen bij vastlegde. Zonder koers null: nooit stil de ingebouwde koers. */
export function summaryFromWooOrder(order: WooOrder, rates: Rates | null = null): OrderSummary | null {
  const totalCents = parseUsdToCents(order.total);
  if (totalCents === null || order.currency !== "USD") return null;
  const koers = parseRates(getMeta(order, "_ssh_rate_srd"), getMeta(order, "_ssh_rate_eur")) ?? rates;
  if (!koers) return null;
  const { srd, eur } = allCurrencies(totalCents, koers);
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
