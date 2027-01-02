import { describe, expect, it, vi } from "vitest";
import snapshot from "@/data/catalog-snapshot.json";
import { addLines, lineKey, type CartLine } from "@/lib/cart";
import type { Product } from "@/lib/catalog/types";
import { bouwWinkel } from "@/lib/catalog/winkel";
import { alleenOphalen, maxPoints, pointsDiscountCents, PREORDER_OPHALEN } from "@/lib/checkout-schema";
import { checkoutInfo, processCheckout, resolveLine, type Resolved } from "@/lib/server/checkout";
import { readEnv } from "@/lib/server/env";
import { mandinfo } from "@/lib/view/mandinfo";
import { WooRefused, type WooClient, type WooOrder } from "@/lib/server/woo";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));

const products = snapshot.products as Product[];
const jersey = products.find((p) => p.slug === "hoeslaken-jersey-wit")!;
const variation = jersey.variations.find((v) => v.stockStatus !== "outofstock")!;
const base = {
  checkoutId: "3f0c6a8e-6a1b-4d7e-9a2c-1b2c3d4e5f60",
  lines: [{ productId: jersey.id, variationId: variation.id, qty: 2 }],
  customer: { firstName: "Test", lastName: "Klant", phone: "+597 8123456", email: "test@example.com" },
  fulfilment: { method: "pickup" },
  expectedTotalCents: variation.priceCents * 2,
  consent: "unset",
  elapsedMs: 5000,
};
const KOERS = { srdPerUsd: 39, eurPerUsd: 0.92 };
const deps = { env: readEnv({ DEMO_MODE: "true" }), catalog: async () => products, log: () => {} };

describe("afrekenen in demo", () => {
  it("rekent met de prijs uit de catalogus en geeft nooit een ordernummer", async () => {
    const r = await processCheckout(base, {}, deps);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.order.orderNumber).toBeNull();
      expect(r.order.totalCents).toBe(variation.priceCents * 2);
    }
  });
  it("gaat door naar het betaalscherm van de demo, met de gekozen munt", async () => {
    const r = await processCheckout({ ...base, currency: "SRD" }, {}, deps);
    expect(r.ok && r.redirect).toBe("/bestelling/1?demo=open&munt=SRD");
  });
  it("weigert een ander bedrag dan de klant zag", async () => {
    const r = await processCheckout({ ...base, expectedTotalCents: 1 }, {}, deps);
    expect(r.ok).toBe(false);
    // Met de prijs van nu per regel, zodat niet alleen het totaal op het scherm verandert.
    if (!r.ok) expect(r).toMatchObject({ code: "price_changed", prices: { [`${base.lines[0].productId}:${base.lines[0].variationId}`]: variation.priceCents } });
  });
  it("telt bezorgkosten op bij bezorgen", async () => {
    const r = await processCheckout({ ...base, fulfilment: { method: "delivery", street: "Kwattaweg 1" } }, {}, deps);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.newTotalCents).toBe(variation.priceCents * 2 + 1000);
  });
  it("weigert producten buiten de winkelstructuur en onbekende varianten", async () => {
    expect(resolveLine(products, { productId: 999999, variationId: 0, qty: 1 })).toBeNull();
    expect(resolveLine(products, { productId: jersey.id, variationId: 0, qty: 1 })).toBeNull();
  });
  it("vangt bots af via honeypot en invultijd", async () => {
    expect((await processCheckout({ ...base, website: "x" }, {}, deps)).ok).toBe(false);
    expect((await processCheckout({ ...base, elapsedMs: 100 }, {}, deps)).ok).toBe(false);
  });
});

describe("de mand op het scherm en de server rekenen hetzelfde", () => {
  // Bevinding 29: twee keer "1 kussen" is niet "2 kussens". De server rekent de prijs van de gekozen variant maal het aantal.
  // Hier met een set van twee die goedkoper is dan twee losse: alleen dan kan het verschil ontstaan.
  const goedkoop = products.map((p) => ({ ...p, variations: p.variations.map((v) => (v.attributes.Aantal === "2 kussens" ? { ...v, priceCents: v.priceCents - 600 } : v)) }));
  const winkel = bouwWinkel(goedkoop);
  const kussens = goedkoop.flatMap((p) => p.variations.filter((v) => v.attributes.Aantal === "1 kussen" && v.stockStatus !== "outofstock").map((v) => ({ p, v })));
  it.each(kussens.map((k) => [k.p.name, k] as const))("twee keer 1 kussen, %s", async (_, { p, v }) => {
    const los: CartLine = { productId: p.id, variationId: v.id, qty: 1, name: p.name, variant: "1 kussen", image: null, priceCents: 1, href: "/product/x" };
    const samen = addLines(addLines([], [los]), [los]);
    expect(samen).toHaveLength(1);
    const scherm = mandinfo(winkel, samen).regels[lineKey(samen[0])].cents * samen[0].qty;
    expect(scherm).toBe(v.priceCents * 2);
    const bestel = (lines: object[]) => processCheckout({ ...base, lines, expectedTotalCents: scherm }, {}, { ...deps, catalog: async () => goedkoop });
    expect(await bestel([{ productId: p.id, variationId: v.id, qty: 2 }])).toMatchObject({ ok: true, order: { totalCents: scherm } });
    // Komen ze toch als twee losse regels binnen, dan is het hetzelfde bedrag.
    expect(await bestel([1, 1].map((qty) => ({ productId: p.id, variationId: v.id, qty })))).toMatchObject({ ok: true, order: { totalCents: scherm } });
  });
});

describe("afrekenen live", () => {
  const secret = "x".repeat(40);
  const env = readEnv({ DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "true", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: secret });
  const total = (variation.priceCents * 2) / 100;
  const order = (extra: Partial<WooOrder> = {}): WooOrder => ({
    id: 77, number: "77", order_key: "wc_order_test", status: "pending", currency: "USD", total: total.toFixed(2), shipping_total: "0", shipping_tax: "0", date_paid_gmt: null, billing: {},
    line_items: [{ product_id: jersey.id, variation_id: variation.id, quantity: 2, name: "x", price: 1, total: total.toFixed(2), total_tax: "0" }],
    meta_data: [{ key: "_ssh_fulfilment", value: "pickup" }, { key: "_ssh_expected_total_usd", value: total.toFixed(2) }], ...extra,
  });
  /** Winkel met een geheugen: na het aanmaken vindt resolve de order. */
  function shop(o: { create?: () => Promise<WooOrder>; states?: Resolved[]; found?: WooOrder } = {}) {
    const created: Record<string, unknown>[] = [];
    const states = [...(o.states ?? [{ orderId: null, busy: false, customerId: null }])];
    const woo = {
      getStockItem: async () => ({ price: (variation.priceCents / 100).toFixed(2), stock_status: "instock", stock_quantity: 9, manage_stock: true, purchasable: true }),
      createOrder: async (p: Record<string, unknown>) => { created.push(p); return o.create ? o.create() : order(); },
      getOrder: async () => o.found ?? order(),
      updateOrder: async (_: number, p: Record<string, unknown>) => order(p as Partial<WooOrder>),
    } as unknown as WooClient;
    const live = { ...deps, env, woo, missing: async () => [], ratesNow: async () => KOERS, wait: async () => {}, resolve: async () => (states.length > 1 ? states.shift()! : states[0]) };
    return { created, live };
  }
  const none = { orderId: null, busy: false, customerId: null };

  it("hangt de bestelling aan de ingelogde klant en zet het nummer in één schrijfwijze", async () => {
    const { created, live } = shop({ states: [{ ...none, customerId: 12 }] });
    const r = await processCheckout({ ...base, customer: { ...base.customer, phone: "0812 34-56" } }, {}, live);
    expect(r.ok).toBe(true);
    expect(created[0]).toMatchObject({ customer_id: 12, billing: { phone: "+5978123456" } });
  });
  it("bestelt als gast zonder klantnummer", async () => {
    const { created, live } = shop();
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect(created[0]).not.toHaveProperty("customer_id");
  });
  it("maakt geen tweede order bij dezelfde poging", async () => {
    const { created, live } = shop({ states: [{ ...none, orderId: 77 }] });
    const r = await processCheckout(base, {}, live);
    expect(r.ok && r.mode === "live" && r.redirect).toContain("/bestelling/77");
    expect(created).toHaveLength(0);
  });
  it("wacht op een verzoek dat net bezig is", async () => {
    const { created, live } = shop({ states: [{ ...none, busy: true }, { ...none, busy: true }, { ...none, orderId: 77 }] });
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect(created).toHaveLength(0);
  });
  it("vindt de order terug als het antwoord van de winkel uitbleef", async () => {
    const { live } = shop({ create: async () => { throw new Error("woo_network_or_timeout"); }, states: [none, { ...none, busy: true }, { ...none, orderId: 77 }] });
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
  });
  it("zegt alleen dat er niets besteld is als dat zeker is", async () => {
    const down = async () => { throw new Error("woo_http_500"); };
    const sure = await processCheckout(base, {}, shop({ create: down }).live);
    const unsure = await processCheckout(base, {}, shop({ create: down, states: [none, { ...none, busy: true }] }).live);
    expect(!sure.ok && sure.message).toContain("Er is niets besteld");
    expect(!unsure.ok && unsure.message).toContain("Betaal nog niets");
  });
  it("neemt een bestaande order met een ander totaal niet aan", async () => {
    const { live } = shop({ states: [{ ...none, orderId: 77 }], found: order({ total: "1.00" }) });
    expect((await processCheckout(base, {}, live)).ok).toBe(false);
  });
  it("wacht niet op een trage catalogus en neemt een verborgen product niet aan", async () => {
    const { created, live } = shop();
    const slow = { ...live, catalog: () => new Promise<Product[]>(() => {}) };
    expect((await processCheckout(base, {}, slow)).ok).toBe(true);
    const hidden = { ...live, woo: { ...live.woo, getStockItem: async () => ({ ...(await live.woo.getStockItem(1)), status: "private" }) } };
    const r = await processCheckout(base, {}, hidden);
    expect(r.ok ? "" : r.code).toBe("out_of_stock");
    expect(created).toHaveLength(1);
  });
  it("maakt niets aan als SleepStore Core net weg is, en is voorzichtig als hij halverwege wegvalt", async () => {
    const gone = async () => { throw new Error("network"); };
    const { created, live } = shop();
    const r = await processCheckout(base, {}, { ...live, resolve: gone });
    expect(created).toHaveLength(0);
    expect(!r.ok && r.message).toContain("Er is niets besteld");
    let calls = 0;
    const halfway = shop({ create: gone }).live;
    const u = await processCheckout(base, {}, { ...halfway, resolve: async () => (calls++ ? gone() : none) });
    expect(!u.ok && u.message).toContain("Betaal nog niets");
  });
  it("is dicht zonder SleepStore Core", async () => {
    const r = await processCheckout(base, {}, { ...shop().live, env: { ...env, core: { secret: "" } } });
    expect(!r.ok && r.code).toBe("not_live");
  });
});

describe("afrekenen live: punten, voorraad en herhaling", () => {
  const env = readEnv({ DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "true", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: "x".repeat(40) });
  const goods = variation.priceCents * 2;
  const dollars = (cents: number) => (cents / 100).toFixed(2);
  const offer = { usable: 400, cost: 100, value: 5 };
  const session = { customerId: 12, sessionVersion: 3 };
  type Shop = { create?: (p: Payload) => WooOrder; update?: (p: Record<string, unknown>) => void; item?: object; known?: Partial<Resolved>; found?: Partial<WooOrder>; offer?: typeof offer | null };
  type Payload = { line_items: Record<string, unknown>[]; meta_data: { key: string; value: string }[]; status: string };
  const stored = (total: number, extra: Partial<WooOrder> = {}): WooOrder => ({
    id: 77, number: "77", order_key: "wc_order_test", status: "pending", currency: "USD", total: dollars(total), shipping_total: "0", shipping_tax: "0", date_paid_gmt: null, billing: {},
    line_items: [{ product_id: jersey.id, variation_id: variation.id, quantity: 2, name: "x", price: 1, total: dollars(total), total_tax: "0" }],
    meta_data: [{ key: "_ssh_fulfilment", value: "pickup" }, { key: "_ssh_expected_total_usd", value: dollars(total) }], ...extra,
  });
  function shop(o: Shop = {}) {
    const created: Payload[] = [];
    const updated: Record<string, unknown>[] = [];
    const logs: unknown[] = [];
    const woo = {
      getStockItem: async () => ({ price: dollars(variation.priceCents), stock_status: "instock", stock_quantity: 9, manage_stock: true, purchasable: true, ...o.item }),
      createOrder: async (p: Payload) => { created.push(p); return o.create ? o.create(p) : stored(Number(p.meta_data.find((m) => m.key === "_ssh_expected_total_usd")!.value) * 100); },
      getOrder: async () => stored(goods, o.found),
      updateOrder: async (_: number, p: Record<string, unknown>) => { o.update?.(p); updated.push(p); return stored(goods, p as Partial<WooOrder>); },
    } as unknown as WooClient;
    const live = { ...deps, env, woo, missing: async () => [], ratesNow: async () => KOERS, wait: async () => {}, resolve: async () => ({ orderId: null, busy: false, customerId: 12, ...o.known }), points: async () => (o.offer === undefined ? offer : o.offer), log: (...a: unknown[]) => void logs.push(a) };
    return { created, updated, logs, live };
  }
  const withPoints = (usePoints: number, discount: number) => ({ ...base, usePoints, expectedTotalCents: goods - discount });
  const meta = (p: Payload, key: string) => p.meta_data.find((m) => m.key === key)?.value;

  it("zet hem pas op wacht op betaling na controle van het totaal, zonder zelf een koers mee te sturen", async () => {
    const { created, updated, live } = shop();
    const r = await processCheckout({ ...base, currency: "EUR" }, {}, live);
    expect(created[0].status).toBe("pending");
    expect(updated).toEqual([{ status: "on-hold" }]);
    expect(meta(created[0], "_ssh_rate_srd")).toBeUndefined();
    expect(meta(created[0], "_ssc_points_use")).toBeUndefined();
    expect(r.ok && r.redirect).toBe("/bestelling/77?key=wc_order_test&munt=EUR");
  });
  it("meldt geen succes als de bestelling op pending blijft, en dezelfde poging maakt het daarna af", async () => {
    let tries = 0;
    const stuck = shop({ update: () => { tries++; throw new Error("woo_http_500"); } });
    const r = await processCheckout(base, {}, stuck.live);
    expect(r).toMatchObject({ ok: false, code: "unavailable" });
    expect(!r.ok && r.message).toContain("Er is niets besteld");
    expect(tries).toBe(2);
    expect(JSON.stringify(stuck.logs)).not.toMatch(/Klant|8123456|example/);
    const again = shop({ known: { orderId: 77 } });
    expect((await processCheckout(base, {}, again.live)).ok).toBe(true);
    expect(again.created).toHaveLength(0);
    expect(again.updated).toEqual([{ status: "on-hold" }]);
  });
  it("bleef alleen het antwoord op de statuswissel uit, dan telt wat er echt staat", async () => {
    let tries = 0;
    const { live } = shop({ update: () => { tries++; throw new Error("woo_network_or_timeout"); }, found: { status: "on-hold" } });
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect(tries).toBe(1);
  });
  it.each([
    ["koersen uit", { missing: async () => ["GET /rates"] }, "not_live"],
    ["betaalbewijs uit", { missing: async () => ["POST /payment/view"] }, "not_live"],
    ["modules niet te lezen", { missing: async () => null }, "unavailable"],
    ["geen koers", { ratesNow: async () => null }, "unavailable"],
  ])("%s: geen nieuwe bestelling", async (_, change, code) => {
    const { created, live } = shop();
    expect(await processCheckout(base, {}, { ...live, ...change })).toMatchObject({ ok: false, code });
    expect(created).toHaveLength(0);
  });
  it("rekent met de koers van de bestelling, anders met die van nu, en nooit stil met de ingebouwde", async () => {
    const nu = async () => ({ srdPerUsd: 41, eurPerUsd: 0.9 });
    const srd = async (found: Partial<WooOrder>, ratesNow: () => Promise<typeof KOERS | null>) => {
      const r = await processCheckout(base, {}, { ...shop({ known: { orderId: 77 }, found }).live, ratesNow });
      return r.ok ? r.order.srd : r.code;
    };
    const vast = { meta_data: [...stored(goods).meta_data, { key: "_ssh_rate_srd", value: "40" }, { key: "_ssh_rate_eur", value: "0.9" }] };
    expect(await srd(vast, nu)).toBe((goods / 100) * 40);
    expect(await srd({}, nu)).toBe((goods / 100) * 41);
    expect(await srd({}, async () => null)).toBe("unavailable");
  });
  it("stuurt de munt en het vinkje voor aanbiedingen mee, en laat ze anders weg", async () => {
    const { created, live } = shop();
    await processCheckout({ ...base, currency: "EUR", offers: true }, {}, live);
    await processCheckout({ ...base, offers: false }, {}, live);
    expect([meta(created[0], "_ssh_currency"), meta(created[0], "_ssc_offers")]).toEqual(["EUR", "yes"]);
    expect([meta(created[1], "_ssh_currency"), meta(created[1], "_ssc_offers")]).toEqual([undefined, undefined]);
  });
  it("annuleert als WooCommerce een ander totaal rekent", async () => {
    const { updated, live } = shop({ create: () => stored(goods + 1) });
    expect((await processCheckout(base, {}, live)).ok).toBe(false);
    expect(updated).toMatchObject([{ status: "cancelled" }]);
  });
  it("gebruikt punten en stuurt het aantal als tekst", async () => {
    const { created, live } = shop();
    expect((await processCheckout(withPoints(200, 1000), { session }, live)).ok).toBe(true);
    expect(meta(created[0], "_ssc_points_use")).toBe("200");
    expect(meta(created[0], "_ssh_expected_total_usd")).toBe(dollars(goods - 1000));
    expect(created[0]).not.toHaveProperty("coupon_lines");
  });
  it.each([
    ["te veel voor deze bestelling", 100_000, offer, true],
    ["geen veelvoud", 150, offer, true],
    ["saldo intussen weg", 100, { ...offer, usable: 0 }, true],
    ["sparen staat uit", 100, null, true],
    ["niet ingelogd", 100, offer, false],
  ])("punten, %s: niets besteld en het juiste nieuwe bedrag", async (_, n, o, loggedIn) => {
    const { created, live } = shop({ offer: o, known: { customerId: loggedIn ? 12 : null } });
    const r = await processCheckout(withPoints(n, 500), { session: loggedIn ? session : null }, live);
    const max = loggedIn && o ? maxPoints(o, goods) : 0;
    expect(r).toMatchObject({ ok: false, code: "points_changed", usePoints: max, newTotalCents: goods - max * 5 });
    expect(created).toHaveLength(0);
  });
  it.each([
    ["ssc_points", { usable: 100 }, 100], ["ssc_points", { usable: 0 }, 0], ["ssc_points_max", { max: 100 }, 100], ["ssc_points", {}, 0], ["ssc_off", {}, 0],
  ])("Core weigert met %s %j: nieuw bedrag tonen, nooit vanzelf opnieuw", async (code, data, max) => {
    const { created, live } = shop({ create: () => { throw new WooRefused(code, data); } });
    const r = await processCheckout(withPoints(200, 1000), { session }, live);
    expect(r).toMatchObject({ ok: false, code: "points_changed", usePoints: max, newTotalCents: goods - max * 5 });
    expect(created).toHaveLength(1);
  });
  it("een gelijktijdig verzoek was eerder (ssc_duplicate): toont die ene bestelling", async () => {
    const states: Resolved[] = [{ orderId: null, busy: false, customerId: null }, { orderId: null, busy: true, customerId: null }, { orderId: 77, busy: false, customerId: null }];
    const { created, live } = shop({ create: () => { throw new WooRefused("ssc_duplicate", {}); } });
    const r = await processCheckout(base, {}, { ...live, resolve: async () => (states.length > 1 ? states.shift()! : states[0]) });
    expect(r.ok && r.redirect).toBe("/bestelling/77?key=wc_order_test");
    expect(created).toHaveLength(1);
  });
  it("Core is even druk: er is niets besteld", async () => {
    const r = await processCheckout(withPoints(200, 1000), { session }, shop({ create: () => { throw new WooRefused("ssc_busy", {}); } }).live);
    expect(!r.ok && r.message).toContain("Er is niets besteld");
  });
  it("stuurt de aanbeveling per regel mee en laat een rare waarde weg", async () => {
    const { created, live } = shop();
    await processCheckout({ ...base, lines: [{ ...base.lines[0], reco: "cart:101" }] }, {}, live);
    await processCheckout({ ...base, lines: [{ ...base.lines[0], reco: "<b>" }] }, {}, live);
    expect(created[0].line_items[0].meta_data).toEqual([{ key: "_ssc_reco", value: "cart:101" }]);
    expect(created[1].line_items[0]).not.toHaveProperty("meta_data");
  });
  it("telt varianten samen als de voorraad bij het product hoort, en laat nabestellen toe", async () => {
    const other = jersey.variations.find((v) => v.id !== variation.id)!;
    const two = { ...base, lines: [base.lines[0], { productId: jersey.id, variationId: other.id, qty: 2 }], expectedTotalCents: goods * 2 };
    const code = async (item: object) => { const r = await processCheckout(two, {}, shop({ item }).live); return r.ok ? "ok" : r.code; };
    expect(await code({ manage_stock: "parent", stock_quantity: 3 })).toBe("out_of_stock");
    expect(await code({ manage_stock: "parent", stock_quantity: 4 })).toBe("ok");
    expect(await code({ manage_stock: true, stock_quantity: 3 })).toBe("ok");
    expect(await code({ manage_stock: "parent", stock_quantity: 0, backorders_allowed: true })).toBe("ok");
  });
  it("zelfde poging met een andere mand: wijst naar de bestelling die er al is", async () => {
    const { created, updated, live } = shop({ known: { orderId: 77 } });
    const change = { ...base, lines: [{ ...base.lines[0], qty: 1 }], expectedTotalCents: variation.priceCents };
    expect(await processCheckout(change, {}, live)).toMatchObject({ ok: false, code: "already_placed", redirect: "/bestelling/77?key=wc_order_test" });
    expect(created).toHaveLength(0);
    // Hij stond nog op pending, dus de winkel wist er nog niets van: eerst vastzetten, dan pas het adres.
    expect(updated).toEqual([{ status: "on-hold" }]);
    const placed = shop({ known: { orderId: 77 }, found: { status: "on-hold" } });
    expect(await processCheckout(change, {}, placed.live)).toMatchObject({ ok: false, code: "already_placed" });
    expect(placed.updated).toHaveLength(0);
    const gone = shop({ known: { orderId: 77 }, found: { status: "cancelled" } }).live;
    expect(await processCheckout(base, {}, gone)).toMatchObject({ ok: false, code: "already_placed" });
  });
  it("een bestelling die op pending blijft hangen geeft nooit een betaalscherm, ook niet met een andere mand", async () => {
    const change = { ...base, lines: [{ ...base.lines[0], qty: 1 }], expectedTotalCents: variation.priceCents };
    const stuck = () => { throw new Error("woo_http_500"); };
    const r = await processCheckout(change, {}, shop({ known: { orderId: 77 }, update: stuck }).live);
    expect(r).toMatchObject({ ok: false, code: "unavailable" });
    expect(r).not.toHaveProperty("redirect");
    expect(!r.ok && r.message).toContain("Er is niets besteld");
    // Is ook niet te zien hoe hij erbij staat, dan zeggen we dat niet.
    const { live } = shop({ known: { orderId: 77 }, update: stuck });
    let reads = 0;
    const blind = { ...live, woo: { ...live.woo, getOrder: async (id: number) => (reads++ ? stuck() : live.woo.getOrder(id)) } };
    const u = await processCheckout(change, {}, blind);
    expect(!u.ok && u.message).toContain("Betaal nog niets");
    // Rekende WooCommerce een ander bedrag, dan gaat hij weg in plaats van vast te staan.
    const wrong = shop({ known: { orderId: 77 }, found: { total: "1.00" } });
    expect(await processCheckout(change, {}, wrong.live)).not.toHaveProperty("redirect");
    expect(wrong.updated).toMatchObject([{ status: "cancelled" }]);
  });
  it("ruimde Core de halve bestelling op (unfinished), dan maakt dezelfde poging een nieuwe", async () => {
    // resolve geeft na het annuleren orderId null, met hetzelfde checkoutId.
    const { created, live } = shop({ known: { orderId: null } });
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect(created.map((p) => meta(p, "_ssh_checkout_id"))).toEqual([base.checkoutId, base.checkoutId]);
  });
  it("bezorgt geen mand waarvan alles nog moet komen, zoals het scherm zegt", async () => {
    const delivery = { ...base, fulfilment: { method: "delivery", street: "Kwattaweg 1" } };
    const method = { enabled: true, costCents: 1000, totalCents: 1000, methodId: "flat_rate", instanceId: 1, title: "Bezorgen" };
    const { created, live } = shop({ item: { stock_status: "onbackorder" } });
    const woo = { ...live.woo, getShippingMethod: async () => method } as unknown as WooClient;
    expect(await processCheckout(delivery, {}, { ...live, woo })).toEqual({ ok: false, code: "validation", message: PREORDER_OPHALEN });
    expect(created).toHaveLength(0);
    expect((await processCheckout(base, {}, live)).ok).toBe(true);
    expect([[], [true], [true, false]].map(alleenOphalen)).toEqual([false, true, false]);
    // In de demo uit de catalogus.
    const later = products.map((p) => (p.id === jersey.id ? { ...p, variations: p.variations.map((v) => ({ ...v, stockStatus: "onbackorder" as const })) } : p));
    expect(await processCheckout(delivery, {}, { ...deps, catalog: async () => later })).toMatchObject({ ok: false, message: PREORDER_OPHALEN });
  });
  it("klikgegevens en internetadres alleen met toestemming, en alleen in de juiste vorm", async () => {
    const ctx = { ip: "1.2.3.4", userAgent: "ua", fbp: "fb.1.1767225600000.123", fbc: "<script>" };
    const { created, live } = shop();
    await processCheckout({ ...base, sourceUrl: "https://kwaad.test/x" }, ctx, live);
    await processCheckout({ ...base, consent: "granted", sourceUrl: "https://sleepstore.sr/dekbed?utm_source=x" }, ctx, live);
    for (const key of ["_ssh_fbp", "_ssh_fbc", "_ssh_client_ip", "_ssh_user_agent"]) expect(meta(created[0], key)).toBeUndefined();
    expect(meta(created[0], "_wc_order_attribution_session_entry")).toBe("https://sleepstore.sr");
    expect([meta(created[1], "_ssh_fbp"), meta(created[1], "_ssh_fbc"), meta(created[1], "_wc_order_attribution_session_entry")]).toEqual([ctx.fbp, undefined, "https://sleepstore.sr/dekbed?utm_source=x"]);
  });
  it("afrekenpagina: koersen en punten alleen als ze er echt zijn", async () => {
    const info = (o: object) => checkoutInfo({ ...shop().live, delivery: async () => 1000, rates: async () => KOERS, session: async () => null, now: () => 5, ...o });
    expect(await info({})).toEqual({ demo: false, open: true, deliveryCents: 1000, rates: KOERS, points: null, startToken: undefined });
    expect(await info({ rates: async () => null })).toMatchObject({ open: false, rates: null });
    expect((await info({ missing: async () => ["POST /payment/view"] })).open).toBe(false);
    expect((await info({ missing: async () => null })).open).toBe(false);
    expect((await info({ session: async () => session })).points).toEqual(offer);
    expect((await info({ session: async () => session, points: async () => ({ ...offer, usable: 50 }) })).points).toBeNull();
  });
});

describe("robots", () => {
  const secret = { SESSION_SECRET: "y".repeat(32), DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "true", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: "x".repeat(40) };
  const live = (now: number) => ({ ...deps, env: readEnv(secret), now: () => now, resolve: async () => ({ orderId: null, busy: false, customerId: null }), missing: async () => [], ratesNow: async () => KOERS, rates: async () => KOERS, delivery: async () => 1000, session: async () => null, wait: async () => {}, woo: { getStockItem: async () => ({ price: "1.00", stock_status: "instock", stock_quantity: 9, manage_stock: true, purchasable: true }) } as unknown as WooClient });
  const T = 1_800_000_000_000;
  const code = async (body: object, now: number, ctx = {}) => { const r = await processCheckout({ ...base, ...body }, ctx, live(now)); return r.ok ? "ok" : r.code; };

  it("meet zelf hoe lang het formulier open stond; een verzonnen of oud bewijs telt niet", async () => {
    const { startToken } = await checkoutInfo(live(T));
    expect(startToken).toMatch(/^1800000000000\./);
    // price_changed: voorbij alle controles, de nepprijs is anders.
    expect(await code({ startToken }, T + 5000)).toBe("price_changed");
    expect(await code({ startToken }, T + 1000)).toBe("validation");
    expect(await code({ startToken, elapsedMs: 10 }, T + 5000)).toBe("validation");
    expect(await code({ startToken: `1.${startToken!.split(".")[1]}` }, T + 5000)).toBe("validation");
    expect(await code({ startToken }, T + 23 * 3_600_000)).toBe("price_changed");
    expect(await code({ startToken }, T + 25 * 3_600_000)).toBe("validation");
    // Zonder bewijs komt het verzoek niet van onze pagina, hoe lang de afzender ook zegt te hebben gewacht.
    expect(await code({}, T + 5000)).toBe("validation");
  });
  it("vijf nieuwe bestellingen per uur per mailadres; opnieuw proberen telt niet", async () => {
    const id = (n: number) => `3f0c6a8e-6a1b-4d7e-9a2c-0000000000${10 + n}`;
    const { startToken } = await checkoutInfo(live(T - 5000));
    const customer = { ...base.customer, email: "robot@example.com", phone: "+597 8654321" };
    for (let n = 0; n < 5; n++) for (let keer = 0; keer < 2; keer++) expect(await code({ startToken, checkoutId: id(n), customer }, T)).toBe("price_changed");
    expect(await code({ startToken, checkoutId: id(5), customer }, T)).toBe("rate_limited");
    expect(await code({ startToken, checkoutId: id(5), customer: { ...customer, email: "ander@example.com" } }, T + 3_600_001)).toBe("price_changed");
  });
});

describe("punten berekenen", () => {
  it("blijft altijd onder het bedrag van de producten", () => {
    const o = { usable: 1000, cost: 100, value: 5 };
    expect([500, 501, 1000, 1001, 999_999].map((c) => maxPoints(o, c))).toEqual([0, 100, 100, 200, 1000]);
    expect(maxPoints({ ...o, usable: 99 }, 10_000)).toBe(0);
    expect(pointsDiscountCents(o, 300)).toBe(1500);
  });
});

describe("afrekenen live zonder schakelaar", () => {
  it("neemt geen bestelling aan zolang live afrekenen uit staat", async () => {
    const r = await processCheckout(base, {}, { ...deps, env: readEnv({ DEMO_MODE: "false" }) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("not_live");
  });
});
