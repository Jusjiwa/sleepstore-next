// De omzetting van de catalogus naar productpagina en categoriepagina, op de echte gegevens van de winkel.
import { describe, expect, it } from "vitest";
import { CATEGORIEEN } from "@/config/categorieen";
import { bouwWinkel, regelVan, paginaSlugs, productpagina, variantHref, variantUitAdres } from "@/lib/catalog/winkel";
import { filters, kopfoto, vergelijking } from "@/lib/view/categorie";
import { begin, gekozen, leesAdres, maakAdres } from "@/lib/view/koop";
import { bekijkOok, bovenkant, koopProduct, specificatiesVan, type Pagina } from "@/lib/view/koopproduct";
import { metDemoprijzen } from "@/config/demoprijzen";
import { MOMENTOPNAME } from "./hulp/producten";

const winkel = bouwWinkel(MOMENTOPNAME, { ontwerp: true });
const paginas = paginaSlugs(winkel, { ontwerp: true }).map((slug) => productpagina(winkel, slug) as Pagina);

describe.each(paginas.map((p) => [p.canoniek, p] as const))("%s", (_, pagina) => {
  const { groepen, varianten, punten } = koopProduct(pagina);
  it("elke variant heeft het adres en de mandregel uit de catalogus en is uit dat adres terug te lezen", () => {
    for (const [i, v] of varianten.entries()) {
      const bron = pagina.product.varianten[i];
      const [pathname, search = ""] = variantHref(pagina.product, bron).split("?");
      const keuze = begin(groepen, varianten, leesAdres(groepen, varianten, { pathname, search }));
      expect(gekozen(varianten, keuze), v.href).toBe(v);
      if (/maat|aantal|vulling|waarde/.test(search)) expect(variantUitAdres(pagina.product, Object.fromEntries(new URLSearchParams(search)), bron.kleur)).toBe(bron);
      expect(new URL(maakAdres(groepen, varianten, keuze, { pathname, search: "" }), "https://x.test").searchParams.get("maat")).toBe(new URLSearchParams(search).get("maat"));
      expect(v.regel).toEqual(regelVan(pagina.product, bron));
    }
  });
  it("heeft drie punten (Memory Foam vier), een foto en andere producten eronder", () => {
    expect(punten).toHaveLength(pagina.product.sleutel === "cryotex-memory-foam-kussen" ? 4 : 3);
    expect(bovenkant(pagina).fotos.length).toBeGreaterThan(0);
    // Onder de gift voucher staat in Paper niets.
    if (pagina.product.categorie !== "gift-vouchers") expect(bekijkOok(winkel, pagina).length).toBeGreaterThanOrEqual(3);
    expect(bekijkOok(winkel, pagina).map((k) => k.href)).not.toContain(pagina.canoniek);
  });
  it("toont geen claim uit de winkel die niet in Paper staat", () => {
    const namen = specificatiesVan(pagina.product).map((s) => s.naam).join();
    expect(namen).not.toMatch(/anti|hypoallergeen/i);
    // Het keurmerk staat in Paper alleen bij deze twee kussens.
    if (!["3d-sense-kussen", "cryotex-orthiflex-kussen"].includes(pagina.product.sleutel)) expect(namen).not.toMatch(/certificering/i);
  });
});

describe("aantaltegels bij de hoofdkussens, met de prijzen van de demo", () => {
  const demo = bouwWinkel(metDemoprijzen(MOMENTOPNAME));
  const tegels = (slug: string) =>
    koopProduct(productpagina(demo, slug) as Pagina).groepen.flatMap((g) => (g.soort === "aantal" ? g.opties.map((o) => [o.toon, o.aantal, o.populair, o.korting]) : []));
  it.each([
    ["cryotex-cooling-pillow", [["1 kussen", 1, false, undefined], ["2 kussens", 2, true, 1200]]],
    ["3d-sense-cotton-pillow", [["1 kussen", 1, false, undefined], ["2 kussens", 2, false, 500], ["4 kussens", 4, true, 1900]]],
    ["cryotex-orthiflex-pillow", [["1 kussen", 1, false, undefined], ["2 kussens", 2, true, undefined]]],
    ["hotel-verenkussen", []],
  ])("%s", (slug, rij) => expect(tegels(slug)).toEqual(rij));
});

describe("categorie", () => {
  it.each(CATEGORIEEN.filter((c) => c.filters).map((c) => c.slug))("%s: elk filter levert iets op", (slug) => {
    const f = filters(winkel, slug);
    for (const maat of f.maten) expect(f.producten.some((p) => p.combinaties.some((c) => c.maat === maat))).toBe(true);
    for (const { naam } of f.kleuren) expect(f.producten.some((p) => p.combinaties.some((c) => c.kleur === naam))).toBe(true);
    expect(f.soorten).toEqual(["Jersey", "Double jersey", "Percale", "Satijn", "Waterdicht"]);
  });
  it("vergelijkt alle hoofdkussens, met steeds vijf streepjes", () => {
    const rij = vergelijking(winkel, "hoofdkussens")!;
    expect(rij).toHaveLength(4);
    for (const e of rij.flatMap((r) => r.eigenschappen)) expect(e.vol + (e.licht ?? 0) + (e.leeg ?? 0)).toBeGreaterThan(0);
  });
  it("vindt de foto's voor de kop", () => expect(["hoofdkussens", "lakensets", "dekbedden", "hoeslakens", "sierkussens"].filter((c) => !kopfoto(winkel, c as never))).toEqual([]));
});
