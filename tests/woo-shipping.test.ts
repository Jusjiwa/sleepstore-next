// Het bezorgtarief dat de klant ziet moet het bedrag zijn dat WooCommerce in de order rekent: tarief plus BTW.
import { describe, expect, it } from "vitest";
import { readEnv } from "@/lib/server/env";
import { createWooClient } from "@/lib/server/woo";

const env = readEnv({ WOOCOMMERCE_URL: "https://winkel.example.test", WOOCOMMERCE_CONSUMER_KEY: "ck_test", WOOCOMMERCE_CONSUMER_SECRET: "cs_test" });

type Rate = Record<string, unknown>;
const btw = (over: Rate = {}): Rate => ({ country: "SR", state: "", postcodes: [], cities: [], rate: "10.0000", priority: 1, compound: false, shipping: true, class: "standard", order: 0, ...over });

/** Nep WooCommerce: beantwoordt alleen de adressen die getShippingMethod opvraagt. */
function client(o: { cost?: string; taxStatus?: string; calcTaxes?: string; rates?: Rate[]; decimals?: string }) {
  const fetchImpl = (async (url: string | URL | Request) => {
    const path = String(url).replace("https://winkel.example.test/wp-json/wc/v3", "");
    const json = path.startsWith("/shipping/zones/2/methods/9")
      ? { instance_id: 9, title: "Levering in Paramaribo (Zaterdagen)", method_id: "flat_rate", enabled: true, settings: { cost: { value: o.cost ?? "9" }, tax_status: { value: o.taxStatus ?? "taxable" } } }
      : path.startsWith("/settings/general/woocommerce_calc_taxes")
        ? { value: o.calcTaxes ?? "yes" }
        : path.startsWith("/settings/general/woocommerce_price_num_decimals")
          ? { value: o.decimals ?? "2" }
        : path.startsWith("/taxes")
          ? (o.rates ?? [btw()])
          : null;
    return new Response(JSON.stringify(json), { status: json === null ? 404 : 200 });
  }) as typeof fetch;
  return createWooClient(env, fetchImpl);
}
const method = (o: Parameters<typeof client>[0] = {}) => client(o).getShippingMethod("2", "9");

describe("bezorgtarief inclusief BTW", () => {
  it("$9 plus 10% BTW is $9,90 voor de klant, $9 in de order", async () => {
    expect(await method()).toMatchObject({ costCents: 900, totalCents: 990, enabled: true, methodId: "flat_rate", instanceId: 9 });
  });

  it("geen BTW op bezorgen: tarief niet belast, BTW uitgeschakeld, of geen tarief dat voor bezorgen geldt", async () => {
    expect((await method({ taxStatus: "none" })).totalCents).toBe(900);
    expect((await method({ calcTaxes: "no" })).totalCents).toBe(900);
    expect((await method({ rates: [btw({ shipping: false })] })).totalCents).toBe(900);
    expect((await method({ rates: [btw({ country: "NL" })] })).totalCents).toBe(900);
  });

  it("rondt de BTW af op hele centen, een halve cent naar boven", async () => {
    expect((await method({ cost: "9.95" })).totalCents).toBe(995 + 100); // 99,5 cent wordt 100
    expect((await method({ cost: "9.94" })).totalCents).toBe(994 + 99); // 99,4 cent wordt 99
  });

  it("Suriname gaat voor op een tarief voor alle landen met dezelfde prioriteit", async () => {
    expect((await method({ rates: [btw({ country: "", rate: "21.0000" }), btw()] })).totalCents).toBe(990);
  });

  it("niet vast te stellen (samengesteld of per district): geen bedrag, dus bezorgen is niet te bestellen", async () => {
    expect((await method({ rates: [btw({ compound: true })] })).totalCents).toBeNull();
    expect((await method({ rates: [btw({ state: "PM" })] })).totalCents).toBeNull();
  });

  it("winkel op hele dollars: tarief en BTW elk apart afgerond, zoals WooCommerce in de order doet", async () => {
    // Uitkomsten nagemeten met orders in WooCommerce 11.4.2 met 0 decimalen.
    for (const [cost, total] of [["9", 1000], ["4.5", 500], ["9.09", 1000], ["9.5", 1100], ["9.95", 1100], ["14", 1500]] as const) {
      expect(await method({ cost, decimals: "0" })).toMatchObject({ costCents: Math.round(Number(cost) * 100), totalCents: total });
    }
    expect((await method({ taxStatus: "none", decimals: "0" })).totalCents).toBe(900);
  });
});
