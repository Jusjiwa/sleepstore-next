// Kern van het afrekenen: controleren, prijzen opnieuw opbouwen en (live) de WooCommerce order aanmaken.
// Nooit prijzen uit de browser vertrouwen; nooit succes melden zonder een bevestigde WooCommerce order.
import { familyOfProduct } from "@/config/structure";
import { SITE } from "@/config/site";
import { MAX_QTY_PER_LINE, lineKey } from "@/lib/cart";
import snapshot from "@/data/catalog-snapshot.json";
import { variantText } from "@/lib/catalog/format";
import type { Product } from "@/lib/catalog/types";
import { checkoutRequestSchema, type CheckoutInfo, type CheckoutRequest, type CheckoutResponse, type OrderSummary } from "@/lib/checkout-schema";
import { RATES, allCurrencies, centsToDecimalString, parseUsdToCents } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import type { CoreSession } from "./core";
import { getEnv, wooConfigured, type ServerEnv } from "./env";
import { summaryFromWooOrder } from "./order-view";
import { createWooClient, getMeta, type WooClient, type WooOrder } from "./woo";

export interface CheckoutContext {
  ip?: string;
  userAgent?: string;
  fbp?: string;
  fbc?: string;
  /** Ingelogde klant, uit de ondertekende cookie. SleepStore Core controleert of de sessie nog geldig is. */
  session?: CoreSession | null;
}
/** Bestaat deze bestelpoging al, wordt hij nu aangemaakt, en bij welke klant hoort hij. */
export interface Resolved {
  orderId: number | null;
  busy: boolean;
  customerId: number | null;
}
export interface CheckoutDeps {
  env: ServerEnv;
  woo: WooClient;
  resolve: (checkoutId: string, session?: CoreSession | null) => Promise<Resolved>;
  wait: (ms: number) => Promise<void>;
  catalog: () => Promise<Product[]>;
  now: () => number;
  /** Alleen order ID's en codes loggen, nooit persoonsgegevens. */
  log: (msg: string, data?: Record<string, unknown>) => void;
}

type Line = CheckoutRequest["lines"][number];

const MIN_FORM_MS = 3_000;
const CATALOG_WAIT_MS = 2_000;
const PICKUP_TITLE = "Ophalen in de winkel, Hermitage Mall Unit 54";
const DELIVERY_NOTE = "Bezorging uitsluitend op zaterdag binnen Paramaribo. Adres handmatig controleren.";
const NOT_LIVE = "Online bestellen is op dit moment nog niet mogelijk. Bestel via WhatsApp of kom langs in onze winkel.";
const UNCONFIRMED =
  "We konden je bestelling niet bevestigen. Betaal nog niets. Druk opnieuw op bestellen: je bestelling wordt niet dubbel geplaatst. Lukt het niet, neem dan contact op via WhatsApp.";
const UNAVAILABLE = "We konden je bestelling nu niet verwerken. Er is niets besteld. Probeer het zo opnieuw of neem contact op via WhatsApp.";

const fail = (code: Exclude<CheckoutResponse, { ok: true }>["code"], message: string, extra: { fields?: Record<string, string>; newTotalCents?: number } = {}): CheckoutResponse => ({ ok: false, code, message, ...extra });
const priceChanged = (newTotalCents: number) => fail("price_changed", "Het totaalbedrag is gewijzigd. Controleer het nieuwe bedrag en bevestig je bestelling opnieuw.", { newTotalCents });

/** Live bestellen kan alleen met sleutels, SleepStore Core (tegen dubbele bestellingen) en de expliciete schakelaar. */
export const liveReady = (env: ServerEnv) => !env.demoMode && env.liveCheckoutEnabled && wooConfigured(env) && env.core.secret.length >= 32;

function mergeLines(lines: Line[]): Line[] | null {
  const map = new Map<string, Line>();
  for (const l of lines) {
    const k = lineKey(l);
    const prev = map.get(k);
    map.set(k, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
  }
  const merged = [...map.values()];
  return merged.some((l) => l.qty > MAX_QTY_PER_LINE) ? null : merged;
}

/** Zoekt product en variant in de catalogus. Alleen producten uit de winkelstructuur zijn te bestellen. */
export function resolveLine(products: Product[], l: Line) {
  const family = familyOfProduct(l.productId);
  const product = products.find((p) => p.id === l.productId);
  if (!family || !product) return null;
  const variation = l.variationId ? product.variations.find((v) => v.id === l.variationId) : undefined;
  if (product.type === "variable" ? !variation : l.variationId !== 0) return null;
  const color = family.members.find((m) => m.productId === product.id)?.color;
  const name = [family.title, color].filter(Boolean).join(" ");
  return { product, variation, name: variation ? `${name}, ${variantText(variation.attributes)}` : name };
}

function deps(partial: Partial<CheckoutDeps>): CheckoutDeps {
  const env = partial.env ?? getEnv();
  return {
    env,
    woo: partial.woo ?? createWooClient(env),
    catalog: partial.catalog ?? (async () => (await import("@/lib/catalog/source")).getCatalog()),
    resolve:
      partial.resolve ??
      (async (checkoutId, session) => (await import("./core")).core<Resolved>("POST", "/checkout/resolve", { env, body: { checkoutId, ...(session ? { customer: session.customerId, v: session.sessionVersion } : {}) } })),
    wait: partial.wait ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
    now: partial.now ?? Date.now,
    log: partial.log ?? ((msg, data) => console.warn(`[checkout] ${msg}`, data ?? "")),
  };
}

/** Voor de afrekenpagina: kan er besteld worden, en wat kost bezorgen. */
export async function checkoutInfo(partial: Partial<CheckoutDeps> = {}): Promise<CheckoutInfo> {
  const d = deps(partial);
  if (d.env.demoMode) return { demo: true, open: true, deliveryCents: d.env.demoShippingCents };
  if (!liveReady(d.env)) return { demo: false, open: false, deliveryCents: null };
  try {
    const m = await d.woo.getShippingMethod(d.env.woo.shippingZoneId, d.env.woo.shippingInstanceId);
    return { demo: false, open: true, deliveryCents: m.enabled ? m.totalCents : null };
  } catch {
    return { demo: false, open: true, deliveryCents: null };
  }
}

export async function processCheckout(body: unknown, ctx: CheckoutContext = {}, partial: Partial<CheckoutDeps> = {}): Promise<CheckoutResponse> {
  const d = deps(partial);
  const raw = body as Record<string, unknown> | null;
  if (raw && typeof raw === "object" && typeof raw.website === "string" && raw.website !== "") {
    return fail("validation", "Je bestelling kon niet worden verwerkt. Probeer het opnieuw.");
  }
  const parsed = checkoutRequestSchema.safeParse(body);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) fields[issue.path.join(".")] ??= issue.message;
    return fail("validation", "Controleer de gemarkeerde velden.", { fields });
  }
  const req = parsed.data;
  if (req.elapsedMs < MIN_FORM_MS) return fail("validation", "Je bestelling kon niet worden verwerkt. Ververs de pagina en probeer het opnieuw.");
  const lines = mergeLines(req.lines);
  if (!lines) return fail("validation", `Je kunt maximaal ${MAX_QTY_PER_LINE} stuks per product bestellen.`, { fields: { lines: "Te veel stuks." } });

  // Live komen prijs en voorraad hieronder rechtstreeks uit WooCommerce; de catalogus zegt alleen of een product bestaat.
  // Is die net aan het verversen, dan wacht de klant hooguit even en telt de momentopname.
  const match = (products: Product[]) => lines.map((l) => ({ line: l, r: resolveLine(products, l) }));
  const catalog = d.catalog();
  const quick = d.env.demoMode ? await catalog : await Promise.race([catalog, d.wait(CATALOG_WAIT_MS).then(() => snapshot.products as Product[])]);
  let resolved = match(quick);
  if (resolved.some((x) => !x.r)) resolved = match(await catalog);
  const unknown = resolved.find((x) => !x.r);
  if (unknown) return fail("validation", "Een product in je winkelmand bestaat niet meer. Haal het uit je winkelmand en probeer het opnieuw.", { fields: { lines: "Onbekend product." } });

  return d.env.demoMode ? demoCheckout(req, resolved.map((x) => ({ line: x.line, r: x.r! })), d) : liveCheckout(req, lines, ctx, d);
}

function demoCheckout(req: CheckoutRequest, items: { line: Line; r: NonNullable<ReturnType<typeof resolveLine>> }[], d: CheckoutDeps): CheckoutResponse {
  const sold = items.find(({ r }) => (r.variation?.stockStatus ?? r.product.stockStatus) === "outofstock");
  if (sold) return fail("out_of_stock", `${sold.r.name} is helaas niet op voorraad.`, { fields: { lines: sold.r.name } });
  const shippingCents = req.fulfilment.method === "delivery" ? d.env.demoShippingCents : 0;
  const priced = items.map(({ line, r }) => ({ name: r.name, qty: line.qty, lineTotalCents: (r.variation?.priceCents ?? r.product.priceCents) * line.qty }));
  const totalCents = priced.reduce((s, l) => s + l.lineTotalCents, 0) + shippingCents;
  if (req.expectedTotalCents !== totalCents) return priceChanged(totalCents);
  const { srd, eur } = allCurrencies(totalCents, RATES);
  const order: OrderSummary = { mode: "demo", orderNumber: null, createdAt: new Date(d.now()).toISOString(), lines: priced, fulfilment: req.fulfilment.method, shippingCents, totalCents, srd, eur };
  return { ok: true, mode: "demo", order };
}

async function liveCheckout(req: CheckoutRequest, lines: Line[], ctx: CheckoutContext, d: CheckoutDeps): Promise<CheckoutResponse> {
  const { env, woo } = d;
  if (!liveReady(env)) {
    d.log("live checkout dicht");
    return fail("not_live", NOT_LIVE);
  }
  let orderMayExist = false;
  try {
    // (a) Dezelfde checkoutId levert dezelfde order op (een tweede druk op de knop of een nieuwe poging na een fout).
    // SleepStore Core laat per checkoutId maar één order toe, ook bij gelijktijdige verzoeken.
    const known = await settled(req.checkoutId, ctx.session, d);
    if (known.busy) return fail("unavailable", UNCONFIRMED);
    if (known.orderId) return await finishExisting(known.orderId, d);

    // (b) Voorraad en prijs per regel, rechtstreeks uit WooCommerce: die prijs is leidend.
    const priced: { line: Line; priceCents: number }[] = [];
    for (const l of lines) {
      const item = await woo.getStockItem(l.productId, l.variationId || undefined);
      const managed = item.manage_stock === true && typeof item.stock_quantity === "number";
      const backorder = item.stock_status === "onbackorder";
      if (!item.purchasable || (item.status && item.status !== "publish") || item.stock_status === "outofstock" || (managed && !backorder && item.stock_quantity! < l.qty)) {
        return fail("out_of_stock", "Een product in je winkelmand is helaas niet (voldoende) op voorraad.", { fields: { lines: lineKey(l) } });
      }
      const priceCents = parseUsdToCents(item.price);
      if (priceCents === null) return fail("unavailable", UNAVAILABLE);
      priced.push({ line: l, priceCents });
    }

    // (c) Bezorgen alleen met een bevestigd WooCommerce tarief. Ophalen is gratis.
    let shippingLine: Record<string, unknown>;
    let shippingCents = 0;
    if (req.fulfilment.method === "delivery") {
      const m = await woo.getShippingMethod(env.woo.shippingZoneId, env.woo.shippingInstanceId);
      if (!m.enabled || m.costCents === null || m.totalCents === null) return fail("unavailable", "Bezorgen is op dit moment niet beschikbaar. Kies ophalen in de winkel of neem contact op via WhatsApp.");
      shippingCents = m.totalCents;
      shippingLine = { method_id: m.methodId, instance_id: String(m.instanceId), method_title: m.title, total: centsToDecimalString(m.costCents) };
    } else {
      shippingLine = { method_id: "local_pickup", method_title: PICKUP_TITLE, total: "0.00" };
    }

    // (d) Wijkt het bedrag af van wat de klant zag, dan niets aanmaken.
    const preTotal = priced.reduce((s, p) => s + p.priceCents * p.line.qty, 0) + shippingCents;
    if (preTotal !== req.expectedTotalCents) return priceChanged(preTotal);

    // (e) Order aanmaken: onbetaald, bankoverschrijving, prijzen van WooCommerce zelf.
    const { customer: c, fulfilment: f } = req;
    const normalized = normalizePhone(c.phone);
    const phone = normalized ? `+${normalized.digits}` : c.phone;
    const address = f.method === "delivery" ? { address_1: f.street, address_2: f.district, city: "Paramaribo", country: "SR" } : {};
    const meta: { key: string; value: string }[] = [
      { key: "_ssh_checkout_id", value: req.checkoutId },
      { key: "_ssh_source", value: SITE.orderSource },
      { key: "_ssh_fulfilment", value: f.method },
      { key: "_ssh_expected_total_usd", value: centsToDecimalString(req.expectedTotalCents) },
      { key: "_ssh_rate_srd", value: String(RATES.srdPerUsd) },
      { key: "_ssh_rate_eur", value: String(RATES.eurPerUsd) },
      { key: "_ssh_consent", value: req.consent },
      { key: "_wc_order_attribution_source_type", value: "typein" },
      { key: "_wc_order_attribution_session_entry", value: sourceUrl(req.sourceUrl) },
    ];
    if (req.consent === "granted") {
      const extra = { _ssh_fbp: ctx.fbp, _ssh_fbc: ctx.fbc, _ssh_user_agent: ctx.userAgent?.slice(0, 300), _ssh_client_ip: ctx.ip };
      for (const [key, value] of Object.entries(extra)) if (value) meta.push({ key, value });
    }
    orderMayExist = true;
    const payload = {
      status: "pending",
      payment_method: "bacs",
      payment_method_title: "Bankoverschrijving",
      set_paid: false,
      ...(known.customerId ? { customer_id: known.customerId } : {}),
      billing: { first_name: c.firstName, last_name: c.lastName, phone, email: c.email, ...address },
      ...(f.method === "delivery" ? { shipping: { first_name: c.firstName, last_name: c.lastName, ...address }, customer_note: DELIVERY_NOTE } : {}),
      line_items: priced.map((p) => ({ product_id: p.line.productId, ...(p.line.variationId ? { variation_id: p.line.variationId } : {}), quantity: p.line.qty })),
      shipping_lines: [shippingLine],
      meta_data: meta,
    };
    let created: WooOrder;
    try {
      created = await woo.createOrder(payload);
    } catch (e) {
      // Geen antwoord, of een ander verzoek was eerder. Kijk wat er echt staat voor we iets tegen de klant zeggen.
      const now = await settled(req.checkoutId, null, d);
      if (now.orderId) return await finishExisting(now.orderId, d);
      orderMayExist = now.busy;
      throw e;
    }
    return await finalize(created, req.expectedTotalCents, d);
  } catch (e) {
    d.log("Woo fout tijdens checkout", { error: e instanceof Error ? e.message : "onbekend", orderMayExist });
    return fail("unavailable", orderMayExist ? UNCONFIRMED : UNAVAILABLE);
  }
}

/** Wacht even als een ander verzoek deze bestelling net aan het aanmaken is. */
async function settled(checkoutId: string, session: CoreSession | null | undefined, d: CheckoutDeps): Promise<Resolved> {
  let r = await d.resolve(checkoutId, session);
  for (let i = 0; r.busy && i < 8; i++) {
    await d.wait(1000);
    r = await d.resolve(checkoutId, session);
  }
  return r;
}

async function finishExisting(orderId: number, d: CheckoutDeps): Promise<CheckoutResponse> {
  const order = await d.woo.getOrder(orderId);
  if (!order) return fail("unavailable", UNCONFIRMED);
  // Zelfde regel als bij het aanmaken: het totaal moet zijn wat de klant toen bevestigde.
  return finalize(order, parseUsdToCents(getMeta(order, "_ssh_expected_total_usd") ?? order.total) ?? -1, d);
}

const sourceUrl = (url?: string) => (url && /^https:\/\/[^\s]+$/.test(url) ? url : SITE.url);

/** Totaal van WooCommerce controleren en de status zetten (die stuurt de mails van WooCommerce). */
async function finalize(order: WooOrder, confirmedCents: number, d: CheckoutDeps): Promise<CheckoutResponse> {
  const total = parseUsdToCents(order.total);
  if (total === null || order.currency !== "USD" || total !== confirmedCents) {
    d.log("ordertotaal wijkt af, order geannuleerd", { orderId: order.id, wooTotal: order.total, confirmed: confirmedCents });
    await d.woo
      .updateOrder(order.id, { status: "cancelled", meta_data: [{ key: "_ssh_cancel_reason", value: `total_mismatch:${order.total}` }] })
      .catch(() => d.log("annuleren mislukt", { orderId: order.id }));
    return fail("unavailable", "We konden het totaalbedrag niet bevestigen en hebben je bestelling niet aangenomen. Betaal niets en neem contact op via WhatsApp.");
  }
  let current = order;
  if (current.status === "pending" && d.env.woo.orderStatus === "on-hold") current = await d.woo.updateOrder(order.id, { status: "on-hold" });
  const summary = summaryFromWooOrder(current);
  if (!summary) return fail("unavailable", UNCONFIRMED);
  return { ok: true, mode: "live", order: summary, redirect: `/bestelling/${order.id}?key=${encodeURIComponent(current.order_key)}` };
}
