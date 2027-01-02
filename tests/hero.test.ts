// De titel bovenaan de homepage: "Onze favoriet is terug" alleen als het kussen echt op voorraad is.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StockStatus } from "@/lib/catalog/types";
import { bouwWinkel } from "@/lib/catalog/winkel";
import { resetEnv } from "@/lib/server/env";
import { heroOpVoorraad } from "@/lib/server/hero";
import { homepageBlokken, PAGINAS } from "@/lib/seo";
import { heroVoor } from "@/lib/view/home";
import { product } from "./hulp/producten";

const winkel = vi.hoisted(() => vi.fn());
const life = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ cacheLife: life, cacheTag: () => {} }));
vi.mock("@/lib/catalog", () => ({ winkel }));

const fetchMock = vi.fn<typeof fetch>();
/** De voorraad volgens de catalogus: één stand per aantal kussens. */
const catalogus = (...standen: [StockStatus, number?][]) => winkel.mockResolvedValue(bouwWinkel([product(19021, standen.map(([s, over], i) => [100 + i, { Aantal: `${i + 1} kussens` }, 58 * (i + 1), s, over]), { slug: "cryotex-cooling-pillow" })]));
const winkelZegt = (v: object, status = 200) => fetchMock.mockResolvedValue(Response.json({ status: "publish", purchasable: true, ...v }, { status }));

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock.mockReset());
  vi.spyOn(console, "warn").mockImplementation(() => {});
  life.mockReset();
  for (const [k, v] of Object.entries({ DEMO_MODE: "false", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s" })) vi.stubEnv(k, v);
  resetEnv();
  return () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetEnv();
  };
});

describe("is het kussen terug", () => {
  it("ja, als de catalogus en de winkel het allebei zeggen", async () => {
    catalogus(["outofstock"], ["instock"]);
    winkelZegt({ stock_status: "instock" });
    expect(await heroOpVoorraad()).toBe(true);
    expect(String(fetchMock.mock.calls[0][0])).toBe("https://winkel.test/wp-json/wc/v3/products/19021/variations/101");
    expect(life).toHaveBeenCalledWith({ stale: 60, revalidate: 300, expire: 3600 });
  });
  it("ook als er nog maar een paar zijn", async () => {
    catalogus(["instock", 2]);
    winkelZegt({ stock_status: "instock" });
    expect(await heroOpVoorraad()).toBe(true);
  });
  it.each<[string, [StockStatus]]>([["nalevering", ["onbackorder"]], ["uitverkocht", ["outofstock"]]])("nee bij %s, zonder de winkel iets te vragen", async (_, stand) => {
    catalogus(stand);
    expect(await heroOpVoorraad()).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("nee als het kussen niet in de winkel staat", async () => {
    winkel.mockResolvedValue([]);
    expect(await heroOpVoorraad()).toBe(false);
  });
  it.each([[{ stock_status: "onbackorder" }], [{ stock_status: "outofstock" }], [{ stock_status: "instock", purchasable: false }], [{ stock_status: "instock", status: "private" }], [{}]])("nee als de winkel nu iets anders zegt: %j", async (v) => {
    catalogus(["instock"]);
    winkelZegt(v);
    expect(await heroOpVoorraad()).toBe(false);
  });
  it("nee als de winkel niet antwoordt, ook al zegt de momentopname van wel; een minuut later opnieuw", async () => {
    catalogus(["instock"]);
    fetchMock.mockRejectedValue(new Error("weg"));
    expect(await heroOpVoorraad()).toBe(false);
    winkelZegt({}, 500);
    expect(await heroOpVoorraad()).toBe(false);
    // expire onder 300 maakt er een dynamisch gat van.
    for (const [l] of life.mock.calls) expect(l).toEqual({ stale: 60, revalidate: 60, expire: 3600 });
  });
  it("in de demo telt alleen de catalogus van de demo", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    resetEnv();
    catalogus(["instock"]);
    expect(await heroOpVoorraad()).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("de tekst", () => {
  it("op voorraad", () => expect(heroVoor(true)).toMatchObject({ titel: "Onze favoriet\nis terug", tekst: "Het Memory Foam kussen ligt weer klaar. Bestel online en haal gratis op in de Hermitage Mall." }));
  it("niet op voorraad of onbekend: zelfde foto en knop, geen belofte", () => {
    const { titel, tekst, tekstTelefoon, ...rest } = heroVoor(false);
    expect([titel, tekst, tekstTelefoon]).toEqual(["Memory\nFoam Pillow", ...Array(2).fill("Afstelbaar naar jouw eigen voorkeur. Verkoelend door CryoTex©.")]);
    expect(heroVoor(true)).toMatchObject(rest);
  });
  it("titel, omschrijving en gestructureerde data van de homepage beloven geen voorraad", () => expect(JSON.stringify([PAGINAS.home, homepageBlokken()])).not.toMatch(/voorraad|is terug|ligt weer klaar|InStock|favoriet/i));
});
