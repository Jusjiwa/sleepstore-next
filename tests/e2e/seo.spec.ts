import { expect, test } from "@playwright/test";

/** Zonder JavaScript gelezen, zoals een zoekmachine de HTML krijgt. */
const KRUIMELS: Record<string, string> = { "/contact": "Contact", "/recensies": "Recensies", "/veelgestelde-vragen": "Veelgestelde vragen", "/algemene-voorwaarden": "Algemene voorwaarden" };

test("gestructureerde data staat in de HTML van de server, zonder sterren", async ({ request }) => {
  for (const pad of ["/", ...Object.keys(KRUIMELS)]) {
    const html = await (await request.get(pad)).text();
    const blokken = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    expect(blokken, pad).toHaveLength(1);
    const graaf = blokken[0]["@graph"] ?? [blokken[0]];
    const soorten = graaf.map((b: { "@type": string }) => b["@type"]);
    const verwacht = pad === "/" ? ["WebSite", "Organization", "HomeGoodsStore"] : pad === "/contact" ? ["Organization", "HomeGoodsStore", "BreadcrumbList"] : ["BreadcrumbList"];
    expect(soorten, pad).toEqual(verwacht);
    expect(JSON.stringify(blokken), pad).not.toMatch(/aggregateRating|"review"|FAQPage/i);
    if (pad !== "/") expect(graaf.at(-1).itemListElement.map((k: { name: string }) => k.name)).toEqual(["Home", KRUIMELS[pad]]);
    expect(html.match(/<title>/g), pad).toHaveLength(1);
    expect(html, pad).toMatch(/<link rel="canonical"/);
    expect(html, pad).toMatch(/<meta name="description"/);
  }
});

test("elk adres in de sitemap bestaat", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const paden = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  expect(paden.length).toBeGreaterThan(30);
  expect(new Set(paden).size).toBe(paden.length);
  expect(paden.filter((p) => /sierkussen|account|bestelling|betalen|afrekenen|ontwikkel|zoeken/.test(p))).toEqual([]);
  for (const p of paden) expect((await request.get(p)).status(), p).toBe(200);
});
