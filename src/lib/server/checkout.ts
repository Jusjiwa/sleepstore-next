// Kern van het afrekenen: controleren, prijzen opnieuw opbouwen en (live) de WooCommerce order aanmaken.
// Nooit prijzen uit de browser vertrouwen; nooit succes melden zonder een bevestigde WooCommerce order.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { familyOfProduct } from "@/config/structure";
import { SITE } from "@/config/site";
import { MAX_QTY_PER_LINE, lineKey } from "@/lib/cart";
import snapshot from "@/data/catalog-snapshot.json";
import { variantText } from "@/lib/catalog/format";
import { getCatalog } from "@/lib/catalog/source";
import type { Product } from "@/lib/catalog/types";
import {
  alleenOphalen,
  checkoutRequestSchema,
  maxPoints,
  pointsDiscountCents,
  PREORDER_OPHALEN,
  type CheckoutInfo,
  type CheckoutRequest,
  type CheckoutResponse,
  type OrderSummary,
  type PointsOffer,
} from "@/lib/checkout-schema";
import { RATES, allCurrencies, centsToDecimalString, parseUsdToCents, type Rates } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import { core, type CoreSession } from "./core";
import { getEnv, sessionSecret, wooConfigured, type ServerEnv } from "./env";
import { getPoints, getRatesNow, getShopRates } from "./modules";
import { summaryFromWooOrder } from "./order-view";
import { rateLimit } from "./rate-limit";
import { readSession } from "./session";
import { missingModules } from "./winkelmodules";
import { bezorgtarief } from "./winkelbedragen";
import { createWooClient, getMeta, WooRefused, type WooClient, type WooOrder, type WooStockItem } from "./woo";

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
  /** Wat deze klant aan punten heeft, of null als sparen uit staat of het nu niet te zien is. */
  points: (session: CoreSession) => Promise<PointsOffer | null>;
  /** Alleen voor checkoutInfo: bezorgtarief (bewaard), koersen en de ingelogde klant. */
  delivery: () => Promise<number | null>;
  rates: () => Promise<Rates | null>;
  session: () => Promise<CoreSession | null>;
  /** De koers van dit moment, niet uit de cache. Zonder koers geen bestelling. */
  ratesNow: () => Promise<Rates | null>;
  /** Wat de winkel mist om een bestelling aan te nemen. Leeg: alles staat aan. null: de winkel antwoordt niet. */
  missing: () => Promise<string[] | null>;
  now: () => number;
  /** Alleen order ID's en codes loggen, nooit persoonsgegevens. */
  log: (msg: string, data?: Record<string, unknown>) => void;
}

type Line = CheckoutRequest["lines"][number];

const MIN_FORM_MS = 3_000;
const CATALOG_WAIT_MS = 2_000;
const PICKUP_TITLE = `Ophalen in de winkel, ${SITE.address.line1.replace(",", "")}`;
const DELIVERY_NOTE = "Bezorging uitsluitend op zaterdag binnen Paramaribo. Adres handmatig controleren.";
const NOT_LIVE = "Online bestellen is op dit moment nog niet mogelijk. Bestel via WhatsApp of kom langs in onze winkel.";
const UNCONFIRMED =
  "We konden je bestelling niet bevestigen. Betaal nog niets. Druk opnieuw op bestellen: je bestelling wordt niet dubbel geplaatst. Lukt het niet, neem dan contact op via WhatsApp.";
const UNAVAILABLE = "We konden je bestelling nu niet verwerken. Er is niets besteld. Probeer het zo opnieuw of neem contact op via WhatsApp.";

const ALREADY = "Deze bestelling is al geplaatst. Bekijk eerst die bestelling. Wil je nog iets bestellen, plaats dan een nieuwe bestelling.";

type Failure = Extract<CheckoutResponse, { ok: false }>;
const fail = (code: Failure["code"], message: string, extra: Omit<Failure, "ok" | "code" | "message"> = {}): CheckoutResponse => ({ ok: false, code, message, ...extra });
type Priced = { line: Line; priceCents: number }[];
const pricesOf = (items: Priced) => Object.fromEntries(items.map((p) => [lineKey(p.line), p.priceCents]));
const priceChanged = (newTotalCents: number, items: Priced) => fail("price_changed", "Het totaalbedrag is gewijzigd. Controleer het nieuwe bedrag en bevestig je bestelling opnieuw.", { newTotalCents, prices: pricesOf(items) });

/** Punten kunnen niet zoals gevraagd. Er is dan niets besteld; de klant ziet eerst het nieuwe bedrag en kiest zelf opnieuw. */
function pointsChanged(offer: PointsOffer | null, items: Priced, shippingCents: number): CheckoutResponse {
  const goodsCents = items.reduce((s, p) => s + p.priceCents * p.line.qty, 0);
  const usePoints = offer ? maxPoints(offer, goodsCents) : 0;
  const newTotalCents = goodsCents + shippingCents - (offer ? pointsDiscountCents(offer, usePoints) : 0);
  const message = usePoints ? `Je kunt nu ${usePoints} punten gebruiken. Controleer het nieuwe bedrag en bestel opnieuw.` : "Je kunt nu geen punten gebruiken. Controleer het nieuwe bedrag en bestel opnieuw.";
  return fail("points_changed", message, { usePoints, newTotalCents, prices: pricesOf(items) });
}
/** Korting voor het gevraagde aantal, of null als dat aantal niet mag. */
const discountFor = (offer: PointsOffer | null, points: number, goodsCents: number) =>
  offer && points % offer.cost === 0 && points <= maxPoints(offer, goodsCents) ? pointsDiscountCents(offer, points) : null;

/**
 * Live bestellen kan alleen met sleutels, SleepStore Core (tegen dubbele bestellingen) en de expliciete schakelaar. Dit zegt alleen
 * iets over de instellingen; of de modules in de winkel aan staan en of er een koers is, controleren checkoutInfo en liveCheckout.
 */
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

// Moment waarop de afrekenpagina openging, ondertekend: een robot kan die tijd niet zelf verzinnen, elapsedMs wel.
const START_MAX_MS = 24 * 60 * 60_000;
const signStart = (env: ServerEnv, at: string) => createHmac("sha256", sessionSecret(env)).update(`afrekenen:${at}`).digest("base64url");
const makeStartToken = (env: ServerEnv, now: number) => (sessionSecret(env) ? `${now}.${signStart(env, String(now))}` : undefined);
/** Hoe lang geleden de pagina openging, of null bij een bewijs dat niet van ons is of ouder is dan een dag. */
function startTokenAge(env: ServerEnv, token: string, now: number): number | null {
  const [at = "", signature = ""] = token.split(".");
  const want = Buffer.from(sessionSecret(env) ? signStart(env, at) : "");
  const given = Buffer.from(signature);
  const age = now - Number(at);
  return want.length > 0 && want.length === given.length && timingSafeEqual(want, given) && age >= 0 && age <= START_MAX_MS ? age : null;
}

const HOUR = 60 * 60_000;
/** Nieuwe bestellingen per uur. Een nieuwe poging met hetzelfde checkoutId telt niet mee. Ruim per adres: mobiele klanten delen er vaak een. */
function newAttemptAllowed(req: CheckoutRequest, ctx: CheckoutContext, now: number): boolean {
  if (!rateLimit(`bestelpoging:${req.checkoutId}`, 1, HOUR, now)) return true;
  const phone = normalizePhone(req.customer.phone)?.digits ?? req.customer.phone;
  const ok = [rateLimit(`bestel-mail:${req.customer.email}`, 5, HOUR, now), rateLimit(`bestel-tel:${phone}`, 5, HOUR, now), !ctx.ip || rateLimit(`bestel-ip:${ctx.ip}`, 15, HOUR, now)];
  return ok.every(Boolean);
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
    woo: createWooClient(env),
    catalog: getCatalog,
    resolve: (checkoutId, session) => core<Resolved>("POST", "/checkout/resolve", { env, body: { checkoutId, ...(session ? { customer: session.customerId, v: session.sessionVersion } : {}) } }),
    points: (session) =>
      getPoints(session).then(
        ({ usable, cost, value }) => ({ usable, cost, value }),
        () => null,
      ),
    delivery: bezorgtarief,
    rates: getShopRates,
    ratesNow: getRatesNow,
    missing: missingModules,
    session: readSession,
    wait: (ms) => new Promise((r) => setTimeout(r, ms)),
    now: Date.now,
    log: (msg, data) => console.warn(`[checkout] ${msg}`, data ?? ""),
    ...partial,
  };
}

/** Voor de afrekenpagina: kan er besteld worden, wat kost bezorgen, de koersen en de punten van een ingelogde klant. */
export async function checkoutInfo(partial: Partial<CheckoutDeps> = {}): Promise<CheckoutInfo> {
  const d = deps(partial);
  const { demoMode } = d.env;
  const ready = demoMode || liveReady(d.env);
  const [session, rates, deliveryCents, missing] = await Promise.all([
    ready ? d.session() : null,
    demoMode ? RATES : d.rates(),
    demoMode ? d.env.demoShippingCents : ready ? d.delivery() : null,
    demoMode ? [] : ready ? d.missing() : null,
  ]);
  const offer = session ? await d.points(session) : null;
  // Zonder koers of zonder betaalscherm is een bestelling niet te betalen: dan is bestellen dicht.
  const open = ready && rates !== null && missing?.length === 0;
  return { demo: demoMode, open, deliveryCents, rates, points: offer && offer.usable >= offer.cost ? offer : null, ...(ready ? { startToken: makeStartToken(d.env, d.now()) } : {}) };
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
  // De afrekenpagina van de echte winkel geeft altijd een bewijs mee, dus zonder komt het verzoek niet van die pagina.
  const noToken = d.env.demoMode || !sessionSecret(d.env) ? req.elapsedMs : null;
  const age = req.startToken === undefined ? noToken : startTokenAge(d.env, req.startToken, d.now());
  if (age === null || Math.min(age, req.elapsedMs) < MIN_FORM_MS) return fail("validation", "Je bestelling kon niet worden verwerkt. Ververs de pagina en probeer het opnieuw.");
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

  return d.env.demoMode ? demoCheckout(req, resolved.map((x) => ({ line: x.line, r: x.r! })), ctx, d) : liveCheckout(req, lines, ctx, d);
}

/** Eindigt op het betaalscherm van de demo. Zonder ordernummer: er is niets besteld. */
async function demoCheckout(req: CheckoutRequest, items: { line: Line; r: NonNullable<ReturnType<typeof resolveLine>> }[], ctx: CheckoutContext, d: CheckoutDeps): Promise<CheckoutResponse> {
  const sold = items.find(({ r }) => (r.variation?.stockStatus ?? r.product.stockStatus) === "outofstock");
  if (sold) return fail("out_of_stock", `${sold.r.name} is helaas niet op voorraad.`, { fields: { lines: sold.r.name } });
  if (pickupOnly(req, items.map(({ r }) => r.variation?.stockStatus ?? r.product.stockStatus))) return fail("validation", PREORDER_OPHALEN);
  const shippingCents = req.fulfilment.method === "delivery" ? d.env.demoShippingCents : 0;
  const priced = items.map(({ line, r }) => ({ line, name: r.name, priceCents: r.variation?.priceCents ?? r.product.priceCents }));
  const goodsCents = priced.reduce((s, p) => s + p.priceCents * p.line.qty, 0);
  let discountCents = 0;
  if (req.usePoints) {
    const offer = ctx.session ? await d.points(ctx.session) : null;
    const discount = discountFor(offer, req.usePoints, goodsCents);
    if (discount === null) return pointsChanged(offer, priced, shippingCents);
    discountCents = discount;
  }
  const totalCents = goodsCents + shippingCents - discountCents;
  if (req.expectedTotalCents !== totalCents) return priceChanged(totalCents, priced);
  const { srd, eur } = allCurrencies(totalCents, RATES);
  const order: OrderSummary = { mode: "demo", orderNumber: null, createdAt: new Date(d.now()).toISOString(), lines: priced.map((p) => ({ name: p.name, qty: p.line.qty, lineTotalCents: p.priceCents * p.line.qty })), fulfilment: req.fulfilment.method, shippingCents, totalCents, srd, eur };
  return { ok: true, mode: "demo", order, redirect: `/bestelling/1?demo=${req.fulfilment.method === "delivery" ? "bezorgen" : "open"}${currencyParam(req)}` };
}

const pickupOnly = (req: CheckoutRequest, stock: string[]) => req.fulfilment.method === "delivery" && alleenOphalen(stock.map((s) => s === "onbackorder"));
const currencyParam = (req: CheckoutRequest) => (req.currency ? `&munt=${req.currency}` : "");

/** Is dit product er genoeg? Hoort de voorraad bij het hoofdproduct, dan tellen alle varianten in de mand samen. */
function available(item: WooStockItem, wanted: number) {
  if (!item.purchasable || (item.status && item.status !== "publish") || item.stock_status === "outofstock") return false;
  const counted = item.manage_stock !== false && typeof item.stock_quantity === "number";
  return !counted || item.backorders_allowed === true || item.stock_status === "onbackorder" || item.stock_quantity! >= wanted;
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
    const [known, missing, rates] = await Promise.all([settled(req.checkoutId, ctx.session, d), d.missing(), d.ratesNow()]);
    if (known.busy) return fail("unavailable", UNCONFIRMED);
    if (known.orderId) return await finishExisting(known.orderId, req, lines, rates, d);
    // Een bestelling zonder koers of zonder betaalscherm kan niemand betalen. De ingebouwde koers telt hier nooit.
    if (missing?.length) {
      d.log("module uit, bestellen dicht", { missing });
      return fail("not_live", NOT_LIVE);
    }
    if (!missing || !rates) return fail("unavailable", UNAVAILABLE);
    if (!newAttemptAllowed(req, ctx, d.now())) return fail("rate_limited", "Je hebt net al een paar keer besteld. Probeer het later opnieuw of bestel via WhatsApp.");

    // (b) Voorraad en prijs per regel, rechtstreeks uit WooCommerce: die prijs is leidend.
    const items: WooStockItem[] = [];
    // Vier tegelijk: snel genoeg voor een volle mand, zonder de winkel te overvallen.
    for (let i = 0; i < lines.length; i += 4) items.push(...(await Promise.all(lines.slice(i, i + 4).map((l) => woo.getStockItem(l.productId, l.variationId || undefined)))));
    const stockOwner = (i: number) => (items[i].manage_stock === "parent" ? `product:${lines[i].productId}` : lineKey(lines[i]));
    const wanted = new Map<string, number>();
    lines.forEach((l, i) => wanted.set(stockOwner(i), (wanted.get(stockOwner(i)) ?? 0) + l.qty));
    const priced: Priced = [];
    for (const [i, line] of lines.entries()) {
      if (!available(items[i], wanted.get(stockOwner(i))!)) {
        return fail("out_of_stock", "Een product in je winkelmand is helaas niet (voldoende) op voorraad.", { fields: { lines: lineKey(line) } });
      }
      const priceCents = parseUsdToCents(items[i].price);
      if (priceCents === null) return fail("unavailable", UNAVAILABLE);
      priced.push({ line, priceCents });
    }

    if (pickupOnly(req, items.map((i) => i.stock_status))) return fail("validation", PREORDER_OPHALEN);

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
    const goodsCents = priced.reduce((s, p) => s + p.priceCents * p.line.qty, 0);
    let offer: PointsOffer | null = null;
    let discountCents = 0;
    if (req.usePoints) {
      // customerId komt van Core zelf: alleen dan hoort de bestelling bij deze klant en mogen zijn punten eraf.
      offer = known.customerId && ctx.session ? await d.points(ctx.session) : null;
      const discount = discountFor(offer, req.usePoints, goodsCents);
      if (discount === null) return pointsChanged(offer, priced, shippingCents);
      discountCents = discount;
    }
    const preTotal = goodsCents + shippingCents - discountCents;
    if (preTotal !== req.expectedTotalCents) return priceChanged(preTotal, priced);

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
      // De koersen legt SleepStore Core vast bij het opslaan.
      ...(req.usePoints ? [{ key: "_ssc_points_use", value: String(req.usePoints) }] : []),
      ...(req.currency ? [{ key: "_ssh_currency", value: req.currency }] : []),
      ...(req.offers ? [{ key: "_ssc_offers", value: "yes" }] : []),
      { key: "_ssh_consent", value: req.consent },
      { key: "_wc_order_attribution_source_type", value: "typein" },
      { key: "_wc_order_attribution_session_entry", value: sourceUrl(req.sourceUrl) },
    ];
    if (req.consent === "granted") {
      const clickId = (v?: string) => (v && /^fb\.\d\.\d{10,}\.[\w.-]{1,500}$/.test(v) ? v : undefined);
      const extra = { _ssh_fbp: clickId(ctx.fbp), _ssh_fbc: clickId(ctx.fbc), _ssh_user_agent: ctx.userAgent?.slice(0, 300), _ssh_client_ip: ctx.ip };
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
      line_items: priced.map((p) => ({ product_id: p.line.productId, ...(p.line.variationId ? { variation_id: p.line.variationId } : {}), quantity: p.line.qty, ...(p.line.reco ? { meta_data: [{ key: "_ssc_reco", value: p.line.reco }] } : {}) })),
      shipping_lines: [shippingLine],
      meta_data: meta,
    };
    let created: WooOrder;
    try {
      created = await woo.createOrder(payload);
    } catch (e) {
      if (e instanceof WooRefused && offer) {
        // Core weigerde de punten: er is geen bestelling. Nooit vanzelf opnieuw tegen een ander bedrag.
        const left = e.code === "ssc_points" ? Number(e.data.usable) : e.code === "ssc_points_max" ? Number(e.data.max) : e.code === "ssc_off" ? 0 : null;
        if (left !== null) return pointsChanged({ ...offer, usable: Math.min(offer.usable, left || 0) }, priced, shippingCents);
      }
      // Geen antwoord, of een ander verzoek was eerder. Kijk wat er echt staat voor we iets tegen de klant zeggen.
      const now = await settled(req.checkoutId, null, d);
      if (now.orderId) return await finishExisting(now.orderId, req, lines, rates, d);
      orderMayExist = now.busy;
      throw e;
    }
    return await finalize(created, req, rates, d);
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

/** De bestelling bestaat al. Alleen als hij precies is wat de klant nu bestelt, telt dit als gelukt. */
async function finishExisting(orderId: number, req: CheckoutRequest, lines: Line[], rates: Rates | null, d: CheckoutDeps): Promise<CheckoutResponse> {
  const order = await d.woo.getOrder(orderId);
  if (!order) return fail("unavailable", UNCONFIRMED);
  const content = (l: { product?: number; variation?: number; qty: number }) => `${l.product}:${l.variation || 0}x${l.qty}`;
  const ownCents = parseUsdToCents(getMeta(order, "_ssh_expected_total_usd"));
  const same =
    ownCents === req.expectedTotalCents &&
    getMeta(order, "_ssh_fulfilment") === req.fulfilment.method &&
    order.line_items.map((i) => content({ product: i.product_id, variation: i.variation_id, qty: i.quantity })).sort().join() === lines.map((l) => content({ product: l.productId, variation: l.variationId, qty: l.qty })).sort().join();
  const open = ["pending", "on-hold", "processing", "completed"].includes(order.status);
  if (same && open) return finalize(order, req, rates, d);
  // Op pending weet de winkel nog niets van deze bestelling en is er geen mail: dan krijgt de klant er ook geen betaalscherm van.
  const problem = order.status === "pending" ? await place(order, ownCents, d) : null;
  return problem ?? fail("already_placed", ALREADY, { redirect: payPath(order, req) });
}

const payPath = (order: WooOrder, req: CheckoutRequest) => `/bestelling/${order.id}?key=${encodeURIComponent(order.order_key)}${currencyParam(req)}`;

/** Waar de klant binnenkwam, voor de herkomst in WooCommerce. Alleen een adres van onszelf. */
function sourceUrl(url?: string) {
  const own = URL.canParse(url ?? "") && new URL(url!).origin === new URL(SITE.url).origin;
  return own ? url! : SITE.url;
}

const PLACED = ["on-hold", "processing", "completed"];
/** Twee pogingen. Bleef een antwoord uit, dan kan het toch gelukt zijn: kijk wat er echt staat. null: dat is niet te zien. */
async function placeOnHold(id: number, d: CheckoutDeps): Promise<boolean | null> {
  let now: WooOrder | null = null;
  for (let i = 0; i < 2; i++) {
    now = await d.woo.updateOrder(id, { status: "on-hold" }).catch(() => d.woo.getOrder(id).catch(() => null));
    if (now && PLACED.includes(now.status)) return true;
  }
  return now ? false : null;
}

/**
 * Totaal van WooCommerce controleren en dan pas op "wacht op betaling" zetten: die status stuurt de mail naar de klant.
 * null: de bestelling staat vast. Anders wat de klant te horen krijgt.
 */
async function place(order: WooOrder, expectedCents: number | null, d: CheckoutDeps): Promise<CheckoutResponse | null> {
  const total = parseUsdToCents(order.total);
  if (total === null || order.currency !== "USD" || total !== expectedCents) {
    d.log("ordertotaal wijkt af, order geannuleerd", { orderId: order.id, wooTotal: order.total, confirmed: expectedCents });
    await d.woo
      .updateOrder(order.id, { status: "cancelled", meta_data: [{ key: "_ssh_cancel_reason", value: `total_mismatch:${order.total}` }] })
      .catch(() => d.log("annuleren mislukt", { orderId: order.id }));
    return fail("unavailable", "We konden het totaalbedrag niet bevestigen en hebben je bestelling niet aangenomen. Betaal niets en neem contact op via WhatsApp.");
  }
  const placed = order.status !== "pending" || (await placeOnHold(order.id, d));
  if (placed) return null;
  // Zonder deze stap krijgt de klant geen mail en mist de winkel de bestelling. Dus geen succes: dezelfde poging komt hier via
  // finishExisting terug en maakt het af. Komt die niet, dan annuleert Core hem na een tot twee uur ("unfinished").
  d.log("status op on-hold zetten mislukt", { orderId: order.id });
  return fail("unavailable", placed === false ? UNAVAILABLE : UNCONFIRMED);
}

async function finalize(order: WooOrder, req: CheckoutRequest, rates: Rates | null, d: CheckoutDeps): Promise<CheckoutResponse> {
  const problem = await place(order, req.expectedTotalCents, d);
  if (problem) return problem;
  const summary = summaryFromWooOrder(order, rates);
  return summary ? { ok: true, mode: "live", order: summary, redirect: payPath(order, req) } : fail("unavailable", UNCONFIRMED);
}
