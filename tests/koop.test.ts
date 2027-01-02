import { describe, expect, it } from "vitest";
import { spaarpunten } from "@/lib/checkout-schema";
import { begin, gekozen, kies, laagste, leesAdres, maakAdres, optieUit, seintjeOver, seintjeVoor, voorraadBij, type KeuzeGroep, type Variant } from "@/lib/view/koop";

const v = (kleur: string, maat: string, cents: number, voorraad: Variant["voorraad"] = "op-voorraad", id = cents): Variant => ({ productId: 1, variationId: id, keuzes: { Kleur: kleur, Maat: maat }, cents, voorraad, href: "/product/x", regel: null });
const VARIANTEN = [v("Wit", "80", 1300), v("Wit", "180", 2500), v("Wit", "200", 2700, "uitverkocht"), v("Paars", "80", 1100, "uitverkocht", 5), v("Paars", "180", 2500, "uitverkocht", 6)];
const KLEUR: KeuzeGroep = { soort: "bolletjes", naam: "Kleur", opties: [{ naam: "Paars", hex: "#000" }, { naam: "Wit", hex: "#fff" }] };
const MAAT: KeuzeGroep = { soort: "lijst", naam: "Maat", eerstKiezen: true, opties: [{ naam: "80" }, { naam: "180" }, { naam: "200" }] };

describe("keuze en variant", () => {
  it("geeft pas een variant als alles gekozen is", () => {
    expect(gekozen(VARIANTEN, { Kleur: "Wit" })).toBeNull();
    expect(gekozen(VARIANTEN, { Kleur: "Wit", Maat: "180" })?.cents).toBe(2500);
    expect(gekozen(VARIANTEN, { Kleur: "Groen", Maat: "180" })).toBeNull();
  });
  it("een product zonder keuze is meteen gekozen", () => {
    const een: Variant = { productId: 9, variationId: 0, keuzes: {}, cents: 3471, voorraad: "op-voorraad", href: "/x", regel: null };
    expect(gekozen([een], {})).toBe(een);
  });
  it("één variant met een maat is pas gekozen als de maat gekozen is", () => {
    expect(gekozen([VARIANTEN[0]], { Kleur: "Wit" })).toBeNull();
  });
  it("opent met de eerste kleur die te koop is en zonder maat", () => {
    expect(begin([KLEUR, MAAT], VARIANTEN)).toEqual({ Kleur: "Wit" });
    expect(begin([KLEUR, { ...MAAT, eerstKiezen: false } as KeuzeGroep], VARIANTEN)).toEqual({ Kleur: "Wit", Maat: "80" });
  });
  it("volgt een voorkeur uit het adres, ook als die uitverkocht is, maar geen onzin", () => {
    expect(begin([KLEUR, MAAT], VARIANTEN, { Kleur: "Paars" })).toEqual({ Kleur: "Paars" });
    expect(begin([KLEUR, MAAT], VARIANTEN, { Kleur: "Onzin" })).toEqual({ Kleur: "Wit" });
  });
  it("is alles uitverkocht, dan opent hij met de eerste optie", () => {
    const uit = VARIANTEN.map((x) => ({ ...x, voorraad: "uitverkocht" as const }));
    expect(begin([KLEUR, MAAT], uit)).toEqual({ Kleur: "Paars" });
  });
});

describe("prijs", () => {
  it("is de laagste prijs van wat te koop is", () => {
    expect(laagste(VARIANTEN, {})).toBe(1300);
    expect(laagste(VARIANTEN, { Kleur: "Wit" })).toBe(1300);
  });
  it("is bij een uitverkochte kleur de laagste prijs van die kleur", () => expect(laagste(VARIANTEN, { Kleur: "Paars" })).toBe(1100));
  it("bestaat niet voor een combinatie die er niet is", () => expect(laagste(VARIANTEN, { Kleur: "Groen" })).toBeNull());
  it("geeft een punt per hele dollar", () => expect([spaarpunten(1300), spaarpunten(9999), spaarpunten(50)]).toEqual([13, 99, 0]));
});

describe("voorraadregel", () => {
  const rij = (...voorraad: Variant["voorraad"][]) => voorraad.map((x, i) => v("Wit", String(i), 100, x, i));
  it("is bij een volle keuze precies die variant", () => {
    const alle = rij("op-voorraad", "bijna-uitverkocht", "nalevering", "uitverkocht");
    expect(alle.map((x) => voorraadBij(alle, x.keuzes))).toEqual(alle.map((x) => x.voorraad));
  });
  it("noemt het pas schaars als er niets anders meer is, en uitverkocht als alles op is", () => {
    expect(voorraadBij(rij("bijna-uitverkocht", "op-voorraad", "uitverkocht"), { Kleur: "Wit" })).toBe("op-voorraad");
    expect(voorraadBij(rij("uitverkocht", "bijna-uitverkocht"), { Kleur: "Wit" })).toBe("bijna-uitverkocht");
    expect(voorraadBij(rij("uitverkocht", "nalevering"), { Kleur: "Wit" })).toBe("nalevering");
    expect(voorraadBij(rij("uitverkocht", "uitverkocht"), { Kleur: "Wit" })).toBe("uitverkocht");
    expect(voorraadBij(rij("op-voorraad"), { Kleur: "Groen" })).toBe("uitverkocht");
  });
});

describe("uitverkocht", () => {
  it("kijkt per optie naar de rest van de keuze", () => {
    expect(optieUit(VARIANTEN, {}, "Kleur", "Paars")).toBe(true);
    expect(optieUit(VARIANTEN, { Kleur: "Wit" }, "Maat", "200")).toBe(true);
    expect(optieUit(VARIANTEN, { Kleur: "Wit" }, "Maat", "180")).toBe(false);
  });
  it("noemt in het seintje wat er op is", () => {
    expect(seintjeOver(VARIANTEN, { Kleur: "Paars", Maat: "80" })).toBe("deze kleur");
    expect(seintjeOver(VARIANTEN, { Kleur: "Wit", Maat: "200" })).toBe("deze maat");
    expect(seintjeOver(VARIANTEN.filter((x) => x.voorraad === "uitverkocht"), { Kleur: "Wit" }, "dit kussen")).toBe("dit kussen");
  });
});

describe("de keuze in het adres", () => {
  const groepen: KeuzeGroep[] = [{ ...KLEUR, adres: { Paars: "paars", Wit: "wit" } }, { ...MAAT, adres: { "80": "80", "180": "180", "200": "200" } } as KeuzeGroep];
  it("is terug te lezen en laat de rest van het adres staan", () => {
    const adres = maakAdres(groepen, VARIANTEN, { Kleur: "Wit", Maat: "180" }, { pathname: "/product/x", search: "?utm_source=fb&kleur=paars" });
    expect(adres).toBe("/product/x?utm_source=fb&kleur=wit&maat=180");
    expect(leesAdres(groepen, VARIANTEN, { pathname: "/product/x", search: adres.split("?")[1] })).toEqual({ Kleur: "Wit", Maat: "180" });
  });
  it("negeert woorden die niet bestaan", () => expect(leesAdres(groepen, VARIANTEN, { pathname: "/product/x", search: "?kleur=zwart&maat=999" })).toEqual({}));
});

describe("een andere optie kiezen", () => {
  const alleen = [v("Wit", "80", 1300), v("Paars", "180", 2500)];
  it("laat de maat staan als die er in de nieuwe kleur is", () => expect(kies([KLEUR, MAAT], VARIANTEN, { Kleur: "Wit", Maat: "180" }, "Kleur", "Paars")).toEqual({ Kleur: "Paars", Maat: "180" }));
  it("kiest de enige maat die er in die kleur is", () => expect(kies([KLEUR, MAAT], alleen, { Kleur: "Wit", Maat: "80" }, "Kleur", "Paars")).toEqual({ Kleur: "Paars", Maat: "180" }));
});

it("meldt aan voor het hele product als alles ervan op is, en anders voor precies deze maat", () => {
  const apart = [{ ...v("Wit", "200", 2700, "uitverkocht"), productId: 1 }, { ...v("Wit", "80", 1300), productId: 1 }, { ...v("Paars", "80", 1100, "uitverkocht", 5), productId: 2 }];
  expect(seintjeVoor(apart, { Kleur: "Wit", Maat: "200" })).toEqual({ productId: 1, variationId: 2700 });
  expect(seintjeVoor(apart, { Kleur: "Paars" })).toEqual({ productId: 2, variationId: 0 });
});
