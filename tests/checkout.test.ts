import { describe, expect, it } from "vitest";
import snapshot from "@/data/catalog-snapshot.json";
import type { Product } from "@/lib/catalog/types";
import { processCheckout, resolveLine, type Resolved } from "@/lib/server/checkout";
import { readEnv } from "@/lib/server/env";
import type { WooClient, WooOrder } from "@/lib/server/woo";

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
  it("weigert een ander bedrag dan de klant zag", async () => {
    const r = await processCheckout({ ...base, expectedTotalCents: 1 }, {}, deps);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("price_changed");
  });
  it("telt bezorgkosten op bij bezorgen", async () => {
    const r = await processCheckout({ ...base, fulfilment: { method: "delivery", street: "Kwattaweg 1" } }, {}, deps);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.newTotalCents).toBe(variation.priceCents * 2 + 990);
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

describe("afrekenen live", () => {
  const secret = "x".repeat(40);
  const env = readEnv({ DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "true", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: secret, WOO_ORDER_STATUS: "pending" });
  const total = (variation.priceCents * 2) / 100;
  const order = (extra: Partial<WooOrder> = {}): WooOrder => ({
    id: 77, number: "77", order_key: "wc_order_test", status: "pending", currency: "USD", total: total.toFixed(2), shipping_total: "0", shipping_tax: "0", date_paid_gmt: null, billing: {}, line_items: [],
    meta_data: [{ key: "_ssh_expected_total_usd", value: total.toFixed(2) }], ...extra,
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
    const live = { ...deps, env, woo, wait: async () => {}, resolve: async () => (states.length > 1 ? states.shift()! : states[0]) };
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

describe("afrekenen live zonder schakelaar", () => {
  it("neemt geen bestelling aan zolang live afrekenen uit staat", async () => {
    const r = await processCheckout(base, {}, { ...deps, env: readEnv({ DEMO_MODE: "false" }) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("not_live");
  });
});
