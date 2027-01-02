import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { resetEnv } from "@/lib/server/env";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce(Response.json(body, { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  for (const [k, v] of Object.entries({ DEMO_MODE: "false", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: "x".repeat(32), SESSION_SECRET: "y".repeat(32) })) vi.stubEnv(k, v);
  resetEnv();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fetchMock.mockReset();
  resetEnv();
});

const post = (path: string, body: unknown, origin = "https://sleepstore.test") =>
  new NextRequest(`https://sleepstore.test${path}`, { method: "POST", headers: { origin, host: "sleepstore.test", "x-forwarded-for": "1.2.3.4" }, body: JSON.stringify(body) });

describe("lezen uit SleepStore Core", () => {
  it("koersen, en null als er iets niet klopt", async () => {
    const { getShopRates } = await import("@/lib/server/modules");
    answer(200, { srd: 39, eur: 0.93, updatedAt: 1 });
    expect(await getShopRates()).toEqual({ srdPerUsd: 39, eurPerUsd: 0.93 });
    answer(200, { srd: 39, eur: 0.931 });
    expect(await getShopRates()).toBeNull();
    answer(404, { code: "rest_no_route", message: "module staat uit" });
    expect(await getShopRates()).toBeNull();
  });

  it("recensies en voorraad breken nooit een pagina", async () => {
    const { getReviews, getStock } = await import("@/lib/server/modules");
    answer(200, { score: "4.8", count: 19, reviews: [{ onzin: true }] });
    expect(await getReviews()).toBeNull();
    answer(200, { products: [{ id: 1, inStock: false, low: false, variations: [{ id: 2, inStock: false, low: false }] }], at: 1 });
    expect((await getStock())?.products[0].variations?.[0].id).toBe(2);
  });
});

describe("foto bij een recensie", () => {
  const r = { id: 1, name: "Ana", text: "Top", source: "google", month: "", featured: false, products: [], categories: [] };
  it("neemt een foto over en laat een recensie zonder (goede) foto gewoon staan", async () => {
    const { reviewsSchema } = await import("@/lib/server/modules");
    const photos = ["https://sleepstore.sr/wp-content/uploads/a-150x150.jpg", null, undefined, "javascript:alert(1)"];
    const d = reviewsSchema.parse({ score: "4.8", count: 4, reviews: photos.map((photo) => ({ ...r, photo })) });
    expect(d.reviews.map((x) => x.photo)).toEqual([photos[0], null, null, null]);
  });
});

describe("POST /api/stock-alert", () => {
  const good = { productId: 12, phone: "8681234", consent: true };

  it("stuurt een goede aanmelding ondertekend door", async () => {
    const { POST } = await import("@/app/api/stock-alert/route");
    answer(200, { ok: true });
    expect((await POST(post("/api/stock-alert", good))).status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://winkel.test/wp-json/sleepstore/v1/stock-alert");
    expect(JSON.parse(String(init?.body))).toEqual({ ...good, variationId: 0, ip: "1.2.3.4" });
    expect(new Headers(init?.headers).get("X-SSC-Signature")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("weigert zonder toestemming, van een andere site en zonder instellingen", async () => {
    const { POST } = await import("@/app/api/stock-alert/route");
    expect((await POST(post("/api/stock-alert", { ...good, consent: false }))).status).toBe(400);
    expect((await POST(post("/api/stock-alert", { ...good, phone: "468000" }))).status).toBe(400); // vast nummer
    expect((await POST(post("/api/stock-alert", good, "https://ander.test"))).status).toBe(403);
    vi.stubEnv("SLEEPSTORE_CORE_SECRET", "");
    resetEnv();
    expect((await POST(post("/api/stock-alert", good))).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("geeft de tekst van de winkel door", async () => {
    const { POST } = await import("@/app/api/stock-alert/route");
    answer(409, { code: "ssc_in_stock", message: "Dit product is gewoon op voorraad." });
    const r = await POST(post("/api/stock-alert", good));
    expect(r.status).toBe(409);
    expect(await r.json()).toMatchObject({ ok: false, code: "ssc_in_stock" });
  });
});

describe("POST /api/search-log", () => {
  it("merkt een storing niet", async () => {
    const { POST } = await import("@/app/api/search-log/route");
    fetchMock.mockRejectedValueOnce(new Error("weg"));
    expect((await POST(post("/api/search-log", { term: "kussen", results: 3 }))).status).toBe(204);
    expect((await POST(post("/api/search-log", { term: "", results: 3 }))).status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/reco-log", () => {
  const event = { type: "shown", place: "cart", from: 101, to: 202 };
  it("geeft hooguit 20 geldige regels door, zonder bezoeker, en merkt een storing niet", async () => {
    const { POST } = await import("@/app/api/reco-log/route");
    fetchMock.mockRejectedValueOnce(new Error("weg"));
    const bad = [{ events: [] }, { events: Array(21).fill(event) }, { events: [{ ...event, place: "home" }] }, { events: [{ ...event, from: "101" }] }];
    for (const body of [{ events: [event] }, ...bad]) expect((await POST(post("/api/reco-log", body))).status).toBe(204);
    expect((await POST(post("/api/reco-log", { events: [event] }, "https://ander.test"))).status).toBe(204);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ events: [event] });
  });
});

describe("aanbeveling in de winkelmand", () => {
  it("blijft bewaard, en een rare waarde valt weg", async () => {
    const { addLines, parseStoredCart } = await import("@/lib/cart");
    const line = { productId: 1, variationId: 0, qty: 1, name: "a", variant: "", image: null, priceCents: 100, href: "/product/a", reco: "cart:101" };
    expect(parseStoredCart(JSON.stringify([line]))[0].reco).toBe("cart:101");
    expect(parseStoredCart(JSON.stringify([{ ...line, reco: "x" }]))[0]).not.toHaveProperty("reco");
    expect(addLines([line], [{ ...line, reco: "product:5" }])[0]).toMatchObject({ qty: 2, reco: "cart:101" });
  });
});
