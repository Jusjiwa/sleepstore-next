// De koers, de bezorgkosten en de modules uit de winkel, ook als die niet antwoordt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RATES, formatUsdSrd, setRates } from "@/lib/money";
import { resetEnv } from "@/lib/server/env";

const life = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: life, cacheTag: () => {} }));

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
const LIVE = { DEMO_MODE: "false", VERCEL_ENV: "production", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", SLEEPSTORE_CORE_SECRET: "x".repeat(32), SESSION_SECRET: "y".repeat(32) };
const use = (vars: Record<string, string>) => {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  resetEnv();
};
beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  use(LIVE);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  life.mockReset();
  setRates(RATES);
  resetEnv();
});

describe("de winkel antwoordt niet", () => {
  it("tijdens de bouw gooit geen enkele functie met use cache, en wordt het antwoord maar kort bewaard", async () => {
    use({ NEXT_PHASE: "phase-production-build" });
    fetchMock.mockRejectedValue(new Error("weg"));
    const { nietBewaren } = await import("@/lib/server/bewaren");
    expect(nietBewaren(new Error("weg"))).toBeNull();
    const { getReviews, getShopRates, getStock } = await import("@/lib/server/modules");
    expect(await Promise.all([getShopRates(), getReviews(), getStock()])).toEqual([null, null, null]);
    expect(life).toHaveBeenCalledTimes(4);
    // expire onder 300 maakt er een dynamisch gat van.
    for (const [l] of life.mock.calls) expect(l).toEqual({ stale: 60, revalidate: 60, expire: 600 });
  });
  it("op de draaiende site gooit de functie juist wel, zodat de vorige goede waarde blijft staan", async () => {
    const { nietBewaren } = await import("@/lib/server/bewaren");
    expect(() => nietBewaren(new Error("weg"))).toThrow("weg");
    expect(life).not.toHaveBeenCalled();
  });
});

describe("koers voor de weergave", () => {
  const koers = async () => (await import("@/lib/server/winkelbedragen")).koersVoorWeergave();
  it("volgt de winkel, en houdt de laatste goede als die zwijgt", async () => {
    answer(200, { srd: 41, eur: 0.9 });
    expect(await koers()).toEqual({ srdPerUsd: 41, eurPerUsd: 0.9 });
    answer(503, {});
    expect(await koers()).toEqual({ srdPerUsd: 41, eurPerUsd: 0.9 });
  });
  it("zet de koers klaar voor elke prijs", async () => {
    const { formatUsdSrd: nieuw } = await import("@/lib/money");
    answer(200, { srd: 41, eur: 0.9 });
    await koers();
    expect(nieuw(10_000)).toBe("$100 · SRD 4.100");
    expect(formatUsdSrd(10_000)).toBe("$100 · SRD 3.900");
  });
  it.each<Record<string, string>>([{ DEMO_MODE: "true" }, { VERCEL_ENV: "preview" }])("vraagt niets in %j", async (vars) => {
    use(vars);
    expect(await koers()).toEqual(RATES);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("bezorgkosten voor de teksten", () => {
  const lees = async () => (await import("@/lib/server/winkelbedragen")).bezorgen();
  it("demo en preview: het bedrag uit het ontwerp", async () => {
    use({ VERCEL_ENV: "preview" });
    expect(await lees()).toEqual({ koers: RATES, kostenUsdCents: 1000 });
  });
  it("winkel zwijgt: geen bedrag", async () => {
    fetchMock.mockRejectedValue(new Error("weg"));
    expect(await lees()).toEqual({ koers: RATES });
  });
});

describe("modules die een bestelling nodig heeft", () => {
  const lees = async () => (await import("@/lib/server/winkelmodules")).missingModules();
  const routes = (...lijst: [string, string][]) => ({ routes: Object.fromEntries(lijst.map(([pad, m]) => [`/sleepstore/v1${pad}`, { methods: [m] }])) });
  const alles: [string, string][] = [["/checkout/resolve", "POST"], ["/rates", "GET"], ["/payment/view", "POST"], ["/payment/proof", "POST"]];
  it("ziet wat er ontbreekt", async () => {
    answer(200, routes(...alles));
    expect(await lees()).toEqual([]);
    answer(200, routes(...alles.slice(0, 2)));
    expect(await lees()).toEqual(["POST /payment/view", "POST /payment/proof"]);
    answer(404, { code: "rest_no_route" });
    expect(await lees()).toHaveLength(4);
  });
  it("weet het niet bij een storing", async () => {
    answer(500, {});
    expect(await lees()).toBeNull();
    answer(200, { iets: "anders" });
    expect(await lees()).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("weg"));
    expect(await lees()).toBeNull();
  });
});
