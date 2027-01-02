import { describe, expect, it, vi } from "vitest";
import { CATEGORIEEN } from "@/config/categorieen";
import { bouwWinkel, paginaSlugs, productpagina, type WinkelProduct } from "@/lib/catalog/winkel";
import { categorieSeo, contactBlokken, homepageBlokken, jsonLdTekst, kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS, productBlokken, productgegevens, productSeo, sitemapPaden, SLUGS_MET_EIGEN_TITEL, winkelgegevens } from "@/lib/seo";
import { MOMENTOPNAME, product } from "./hulp/producten";

const echt = bouwWinkel(MOMENTOPNAME);
const demo = bouwWinkel(MOMENTOPNAME, { ontwerp: true });
const pagina = (w: WinkelProduct[], slug: string) => {
  const p = productpagina(w, slug);
  if (p?.soort !== "pagina") throw new Error(slug);
  return p;
};
const BASIS = "https://winkel.example.test";
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- vrije JSON
type Vrij = any;

describe("titel en omschrijving", () => {
  const paginas = [...Object.values(PAGINAS), ...CATEGORIEEN.map((c) => categorieSeo(c.slug)), ...paginaSlugs(demo, { ontwerp: true }).map((s) => productSeo(pagina(demo, s)))];

  it("zijn overal uniek en niet te lang", () => {
    for (const veld of ["titel", "omschrijving", "pad"] as const) {
      const lijst = paginas.map((p) => p[veld]);
      expect(lijst.filter((x, i) => lijst.indexOf(x) !== i), veld).toEqual([]);
    }
    for (const p of paginas) {
      expect(p.titel.endsWith("| SleepStore"), p.titel).toBe(true);
      expect(p.titel.length, p.titel).toBeLessThanOrEqual(60);
      expect(p.omschrijving.length, p.omschrijving).toBeLessThanOrEqual(160);
    }
  });

  it("gebruiken de titels uit het SEO document, op bestaande pagina's", () => {
    const slugs = paginaSlugs(echt);
    for (const s of SLUGS_MET_EIGEN_TITEL) expect(slugs, s).toContain(s);
    expect(productSeo(pagina(echt, "cryotex-cooling-comforter"))).toEqual({
      titel: "Verkoelend dekbed kopen in Suriname | SleepStore",
      omschrijving: "Licht verkoelend dekbed dat koel aanvoelt op je huid. Ophalen in Hermitage Mall of op zaterdag bezorgd in Paramaribo.",
      pad: "/product/cryotex-cooling-comforter",
    });
  });

  it("geven Next een volledige titel, een vast adres en alle velden voor delen", () => {
    const m = metadataVan(PAGINAS.contact);
    expect(m.title).toEqual({ absolute: "Contact en openingstijden | SleepStore" });
    expect(m.alternates?.canonical).toBe("/contact");
    expect(m.openGraph).toMatchObject({ siteName: "SleepStore", locale: "nl_SR", url: "/contact", title: "Contact en openingstijden | SleepStore" });
  });
});

describe("sitemap", () => {
  it("bevat alleen wat te koop is, zonder ontwerpgegevens en doorverwijzingen", () => {
    const paden = sitemapPaden(demo);
    expect(paden).toEqual(sitemapPaden(echt));
    expect(new Set(paden).size).toBe(paden.length);
    expect(paden).toContain("/");
    expect(paden).not.toContain("/sierkussens");
    expect(paden).not.toContain("/product/hoeslaken-jersey-paars");
  });
});

describe("gestructureerde data", () => {
  it("heeft nergens sterren, recensies, vragen of keurmerken", () => {
    const alles = JSON.stringify([homepageBlokken(), contactBlokken(), ...paginaSlugs(demo, { ontwerp: true }).map((s) => productBlokken(pagina(demo, s)))]);
    expect(alles).not.toMatch(/aggregateRating|"review|ratingValue|FAQPage|OEKO|keurmerk|"anti|antimicro/i);
    expect(alles).not.toMatch(/dreamhouse|prima\s?vera/i);
  });

  it("beschrijft de winkel volledig, met een eigen basisadres en het echte bezorgbedrag", () => {
    const w = winkelgegevens(BASIS, 1200) as Vrij;
    expect(w["@type"]).toBe("HomeGoodsStore");
    expect(w.address).toEqual({ "@type": "PostalAddress", streetAddress: "Hermitage Mall, Unit 54 (boven de DA)", addressLocality: "Paramaribo", addressCountry: "SR" });
    expect(w.telephone).toBe("+597468000");
    expect(w.openingHoursSpecification[0]).toMatchObject({ opens: "09:00:00", closes: "21:00:00" });
    expect(w.openingHoursSpecification[0].dayOfWeek).toHaveLength(6);
    expect(w.openingHoursSpecification[0].dayOfWeek).not.toContain("https://schema.org/Sunday");
    expect(w.hasMerchantReturnPolicy).toEqual({ "@type": "MerchantReturnPolicy", merchantReturnLink: `${BASIS}/algemene-voorwaarden` });
    expect(w.hasShippingService.shippingConditions.shippingRate).toMatchObject({ value: "12.00", currency: "USD" });
    expect(JSON.stringify(homepageBlokken(BASIS))).not.toContain("https://sleepstore.sr/#");
  });

  it("noemt in de echte winkel geen bezorgbedrag dat niet uit de winkel komt", () => {
    expect(winkelgegevens()).toHaveProperty("hasShippingService");
    vi.stubEnv("DEMO_MODE", "false");
    expect(winkelgegevens()).not.toHaveProperty("hasShippingService");
    expect(winkelgegevens(BASIS, 1200)).toHaveProperty("hasShippingService");
    vi.unstubAllEnvs();
  });

  it("geeft elke variant een eigen nummer, prijs in dollars, voorraad en adres", () => {
    const w = bouwWinkel([product(7431, [[1, { Maat: "80/100 x 200 cm" }, 13], [2, { Maat: "140 x 200 cm" }, 15, "outofstock"]]), product(4433, [[3, { Maat: "80/100 x 200 cm" }, 13, "instock", 2], [4, { Maat: "140 x 200 cm" }, 15, "onbackorder"]])]);
    const g = productgegevens(pagina(w, "hoeslaken-jersey-wit"), BASIS) as Vrij;
    expect(g).toMatchObject({ "@type": "ProductGroup", productGroupID: "jersey-hoeslaken", url: `${BASIS}/product/hoeslaken-jersey-wit`, variesBy: ["https://schema.org/color", "https://schema.org/size"] });
    expect(g.hasVariant.map((v: Vrij) => [v.sku, v.color, v.size, v.offers.price, v.offers.priceCurrency, v.offers.availability.split("/").pop(), v.offers.url.slice(BASIS.length)])).toEqual([
      ["1", "Wit", "80/100 × 200 cm", "13.00", "USD", "InStock", "/product/hoeslaken-jersey-wit?kleur=wit&maat=80-100x200"],
      ["2", "Wit", "140 × 200 cm", "15.00", "USD", "OutOfStock", "/product/hoeslaken-jersey-wit?kleur=wit&maat=140x200"],
      ["3", "Paars", "80/100 × 200 cm", "13.00", "USD", "LimitedAvailability", "/product/hoeslaken-jersey-wit?kleur=paars&maat=80-100x200"],
      ["4", "Paars", "140 × 200 cm", "15.00", "USD", "BackOrder", "/product/hoeslaken-jersey-wit?kleur=paars&maat=140x200"],
    ]);
  });

  it("noemt bij een pagina per kleur alleen de eigen varianten voluit en de rest met een adres", () => {
    const g = productgegevens(pagina(echt, "signature-4-delige-beddengoedset-ocean-teal"), BASIS) as Vrij;
    expect(g.url).toBeUndefined();
    const [vol, los] = [g.hasVariant.filter((v: Vrij) => v.offers), g.hasVariant.filter((v: Vrij) => !v.offers)];
    expect(new Set(vol.map((v: Vrij) => v.color))).toEqual(new Set(["Ocean Teal"]));
    expect(los.length).toBeGreaterThan(0);
    for (const v of los) expect(Object.keys(v)).toEqual(["@type", "url"]);
  });

  it("maakt van een kussen één product met de prijs van één stuk, en van de gift voucher drie waardes", () => {
    const w = bouwWinkel([product(19021, [[1, { Aantal: "1 kussen" }, 60], [2, { Aantal: "2 kussens" }, 108]]), product(23101, [[5, { Waarde: "$50" }, 50], [6, { Waarde: "$100" }, 100], [7, { Waarde: "$150" }, 150]])]);
    const kussen = productgegevens(pagina(w, "cryotex-cooling-pillow"), BASIS) as Vrij;
    expect([kussen["@type"], kussen.offers.price]).toEqual(["Product", "60.00"]);
    const bon = productgegevens(pagina(w, "gift-vouchers"), BASIS) as Vrij;
    expect(bon.offers.map((o: Vrij) => o.price)).toEqual(["50.00", "100.00", "150.00"]);
  });

  it("zwijgt over producten die nog niet in de winkel staan", () => {
    expect(productgegevens(pagina(demo, "sierkussen-groen"))).toBeNull();
  });

  it("voldoet voor elk product aan wat Google vraagt: naam, beeld, prijs en uniek nummer", () => {
    for (const slug of paginaSlugs(echt)) {
      const g = productgegevens(pagina(echt, slug), BASIS) as Vrij;
      const vol = g["@type"] === "ProductGroup" ? g.hasVariant.filter((v: Vrij) => v.offers) : [g];
      const nummers = vol.map((v: Vrij) => v.sku);
      expect(new Set(nummers).size, slug).toBe(nummers.length);
      for (const v of vol) {
        expect(v.name, slug).toBeTruthy();
        expect(v.image?.length, `${slug} beeld`).toBeGreaterThan(0);
        for (const o of [v.offers].flat()) expect(Number(o.price), slug).toBeGreaterThan(0);
      }
      expect(jsonLdTekst(g).length, `${slug} grootte`).toBeLessThan(40_000);
    }
  });

  it("maakt een kruimelpad vanaf twee stappen", () => {
    expect(kruimelpad([{ naam: "Home", pad: "/" }])).toBeNull();
    const k = kruimelpad(kruimelsVoorPagina("Lakensets", "/lakensets"), BASIS) as Vrij;
    expect(k.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${BASIS}/` },
      { "@type": "ListItem", position: 2, name: "Lakensets", item: `${BASIS}/lakensets` },
    ]);
  });

  it("kan niet uit het script blok breken", () => {
    const tekst = jsonLdTekst({ "@type": "Product", name: "</script><script>alert(1)</script>" }, null);
    expect(tekst).not.toContain("<");
    expect(JSON.parse(tekst).name).toBe("</script><script>alert(1)</script>");
  });
});
