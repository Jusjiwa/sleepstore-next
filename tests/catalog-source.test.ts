// Live ophalen: weinig verzoeken na elkaar, varianten bij het juiste product.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.stubEnv("WOOCOMMERCE_URL", "https://winkel.example.test");
const { loadLive } = await import("@/lib/catalog/source");
const { ALL_PRODUCT_IDS } = await import("@/config/structure");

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
