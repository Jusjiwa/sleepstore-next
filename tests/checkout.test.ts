import { describe, expect, it } from "vitest";
import snapshot from "@/data/catalog-snapshot.json";
import type { Product } from "@/lib/catalog/types";
import { processCheckout, resolveLine } from "@/lib/server/checkout";
import { readEnv } from "@/lib/server/env";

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

describe("afrekenen live zonder schakelaar", () => {
  it("neemt geen bestelling aan zolang live afrekenen uit staat", async () => {
    const r = await processCheckout(base, {}, { ...deps, env: readEnv({ DEMO_MODE: "false" }) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("not_live");
  });
});
