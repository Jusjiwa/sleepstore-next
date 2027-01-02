// Herkomstcontrole, tellers en de voorraadroute.
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { voorraadHref, voorraadNu } from "@/lib/catalog/voorraad";
import { resetEnv } from "@/lib/server/env";
import { counted, rateLimit } from "@/lib/server/rate-limit";
import { sameOrigin } from "@/lib/server/request";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  resetEnv();
});

describe("herkomst", () => {
  const ok = (h: Record<string, string>) => sameOrigin(new Request("https://sleepstore.test/api/x", { method: "POST", headers: { host: "sleepstore.test", ...h } }));
  const eigen = "https://sleepstore.test/bestelling/1";
  it.each<[string, Record<string, string>, boolean]>([
    ["gewone Origin", { origin: "https://sleepstore.test" }, true],
    ["andere site", { origin: "https://kwaad.test" }, false],
    ["andere site met onze kop en Referer", { origin: "https://kwaad.test", "x-sleepstore": "1", referer: eigen }, false],
    ["formulier, nieuwe browser", { origin: "null", "sec-fetch-site": "same-origin" }, true],
    ["formulier vanaf een andere site, met onze kop", { origin: "null", "sec-fetch-site": "cross-site", "x-sleepstore": "1", referer: eigen }, false],
    ["oude iPhone, formulier met Referer", { origin: "null", referer: eigen }, true],
    ["oude iPhone, formulier zonder Origin", { referer: "https://sleepstore.test/" }, true],
    ["oude iPhone, fetch met onze kop", { origin: "null", "x-sleepstore": "1" }, true],
    ["oude iPhone, Referer van een ander", { origin: "null", referer: "https://kwaad.test/sleepstore.test" }, false],
    ["Referer die op ons lijkt", { origin: "null", referer: "https://sleepstore.test.kwaad.test/" }, false],
    ["niets om op af te gaan", { origin: "null" }, false],
    ["helemaal niets", {}, false],
  ])("%s", (_, h, want) => expect(ok(h)).toBe(want));
});

describe("tellers", () => {
  it("telt per venster en is te lezen zonder mee te tellen", () => {
    expect([1, 2, 3].map(() => rateLimit("a", 2, 1000, 0))).toEqual([true, true, false]);
    expect([counted("a", 999), counted("a", 1000), counted("b", 0)]).toEqual([3, 0, 0]);
    expect(rateLimit("a", 2, 1000, 1000)).toBe(true);
  });
  it("een robot met veel sleutels zet de teller van een lopende bezoeker niet op nul", () => {
    const now = Date.now();
    for (let i = 0; i < 5100; i++) rateLimit(`vol:${i}`, 1, 10, now - 1000);
    for (let i = 0; i < 3; i++) rateLimit("bezoeker", 2, 60_000, now);
    for (let i = 0; i < 2000; i++) rateLimit(`meer:${i}`, 1, 60_000, now);
    expect(rateLimit("bezoeker", 2, 60_000, now)).toBe(false);
  });
});

describe("actuele voorraad", () => {
  const get = async (ids: string) => (await import("@/app/api/voorraad/route")).GET(new NextRequest(`https://sleepstore.test/api/voorraad?ids=${ids}`));
  it("geeft in de demo de momentopname, alleen voor producten van de site", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    resetEnv();
    const res = await get("7431");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage=60");
    const { products } = (await res.json()) as { products: { id: number; variations: { id: number }[] }[] };
    expect(products.map((p) => p.id)).toEqual([7431]);
    expect(products[0].variations.some((v) => v.id === 7434)).toBe(true);
    for (const fout of ["", "1", "abc", "7431,", Array(31).fill("7431").join(",")]) expect((await get(fout)).status, fout).toBe(400);
    expect((await get("7431&nu=1")).status).toBe(400);
  });
  it("heeft één adres per antwoord: een andere volgorde of een dubbel nummer gaat daarheen", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    resetEnv();
    for (const ids of ["23160,7431", "7431,23160,7431"]) {
      const res = await get(ids);
      expect([res.status, res.headers.get("location")]).toEqual([308, "/api/voorraad?ids=7431,23160"]);
    }
    expect((await get("7431,23160")).status).toBe(200);
  });
  it("vraagt het live aan de winkel, en zegt het als die zwijgt", async () => {
    for (const [k, v] of Object.entries({ DEMO_MODE: "false", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: "x".repeat(32) })) vi.stubEnv(k, v);
    resetEnv();
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    const rij = { id: 7431, inStock: true, low: true, variations: [{ id: 7434, inStock: false, low: false }] };
    fetchMock.mockResolvedValueOnce(Response.json({ products: [{ ...rij, sold: 9 }, { id: 23160, inStock: true, low: false }] }));
    expect(await (await get("7431")).json()).toEqual({ ok: true, products: [rij] });
    fetchMock.mockRejectedValueOnce(new Error("weg"));
    const res = await get("7431");
    expect([res.status, res.headers.get("cache-control")]).toEqual([503, "no-store"]);
  });
  it("vertaalt naar de voorraad van een variant en raadt niets", () => {
    const v = (variationId: number, voorraad = "op-voorraad" as const, productId = 1) => ({ productId, variationId, voorraad });
    const lijst = [{ id: 1, inStock: true, low: false, variations: [{ id: 2, inStock: false, low: false }, { id: 3, inStock: true, low: true }, { id: 4, inStock: true, low: false }] }];
    expect([v(2), v(3), v(4), v(9), v(0), v(0, "op-voorraad", 7)].map((x) => voorraadNu(x, lijst))).toEqual(["uitverkocht", "bijna-uitverkocht", "op-voorraad", "op-voorraad", "op-voorraad", "op-voorraad"]);
    expect(voorraadNu({ productId: 1, variationId: 4, voorraad: "nalevering" }, lijst)).toBe("nalevering");
    expect(voorraadNu({ productId: 1, variationId: 4, voorraad: "uitverkocht" }, lijst)).toBe("op-voorraad");
    expect(voorraadHref([3, 1, 3])).toBe("/api/voorraad?ids=1,3");
  });
});
