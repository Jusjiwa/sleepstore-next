// Live ophalen: weinig verzoeken na elkaar, varianten bij het juiste product.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Product } from "@/lib/catalog/types";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.stubEnv("WOOCOMMERCE_URL", "https://winkel.example.test");
const { getCatalog, loadLive } = await import("@/lib/catalog/source");
const { ALL_PRODUCT_IDS } = await import("@/config/structure");
const { KUSSENPRIJZEN } = await import("@/config/demoprijzen");
const { resetEnv } = await import("@/lib/server/env");
const { MOMENTOPNAME } = await import("./hulp/producten");

afterEach(() => vi.unstubAllGlobals());

describe("catalogus live", () => {
  it("haalt varianten per honderd op, nooit twee verzoeken tegelijk", async () => {
    const ids = [...new Set(ALL_PRODUCT_IDS)];
    const child = (id: number) => [id * 10, id * 10 + 1, id * 10 + 2];
    let open = 0;
    const paths: string[] = [];
    vi.stubGlobal("fetch", async (input: string) => {
      expect(++open).toBe(1);
      await new Promise((r) => setTimeout(r, 1));
      open--;
      const url = new URL(input);
      paths.push(url.pathname);
      const include = url.searchParams.get("include")!.split(",").map(Number);
      expect(include.length).toBeLessThanOrEqual(100);
      const price = { price: "10", regular_price: "10", stock_status: "instock", status: "publish" };
      return Response.json(
        url.pathname.endsWith("/variations")
          ? include.map((id) => ({ ...price, id, parent_id: Math.floor(id / 10), attributes: [{ name: "Maat", option: String(id) }] }))
          : include.map((id) => ({ ...price, id, slug: `p${id}`, name: `P${id}`, type: "variable", images: [], short_description: "", variations: child(id) })),
      );
    });
    const products = await loadLive();
    expect(products).toHaveLength(ids.length);
    for (const p of products) expect(p.variations.map((v) => v.id).sort()).toEqual(child(p.id));
    expect(paths).toHaveLength(Math.ceil(ids.length / 100) + Math.ceil((ids.length * 3) / 100));
  });
});

describe("kussenprijzen", () => {
  const ids = KUSSENPRIJZEN.flatMap((k) => k.varianten.map((v) => v.id));
  const prijzen = (producten: Product[]) => Object.fromEntries(producten.flatMap((p) => p.variations).filter((v) => ids.includes(v.id)).map((v) => [v.id, [v.priceCents, v.regularPriceCents]]));
  const catalogus = (env: Record<string, string>) => {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    resetEnv();
    return getCatalog();
  };

  it("de demo toont de afgesproken prijzen zonder actieprijs, en raakt verder niets aan", async () => {
    const demo = await catalogus({ DEMO_MODE: "true" });
    expect(prijzen(demo)).toEqual(Object.fromEntries(KUSSENPRIJZEN.flatMap((k) => k.varianten.map((v) => [v.id, [v.usd * 100, v.usd * 100]]))));
    expect(KUSSENPRIJZEN.map((k) => demo.find((p) => p.id === k.productId)?.priceCents)).toEqual([8900, 5800, 4800, 4800]);
    expect(KUSSENPRIJZEN.map((k) => demo.find((p) => p.id === k.productId)?.slug)).toEqual(KUSSENPRIJZEN.map((k) => k.slug));
    const rest = (producten: Product[]) => producten.filter((p) => !KUSSENPRIJZEN.some((k) => k.productId === p.id)).map((p) => [p.id, p.priceCents, p.variations.map((v) => [v.id, v.priceCents])]);
    expect(rest(demo)).toEqual(rest(MOMENTOPNAME));
  });

  it("buiten de demo geldt de prijs van de winkel, ook als die niet antwoordt", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", async () => Response.json({}, { status: 500 }));
    expect(prijzen(await catalogus({ DEMO_MODE: "false", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s" }))).toEqual(prijzen(MOMENTOPNAME));
  });
});
