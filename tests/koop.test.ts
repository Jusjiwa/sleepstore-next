import { describe, expect, it } from "vitest";
import { begin, besparing, gekozen, laagste, mandregel, optieUit, punten, seintjeOver, type KeuzeGroep, type Variant } from "@/lib/view/koop";

const v = (kleur: string, maat: string, cents: number, voorraad: Variant["voorraad"] = "op-voorraad", id = cents): Variant => ({ productId: 1, variationId: id, keuzes: { Kleur: kleur, Maat: maat }, cents, voorraad, href: "/product/x" });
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
    const een: Variant = { productId: 9, variationId: 0, keuzes: {}, cents: 3471, voorraad: "op-voorraad", href: "/x" };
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
  it("geeft een punt per hele dollar", () => expect([punten(1300), punten(9999), punten(50)]).toEqual([13, 99, 0]));
});

describe("staffelkorting uit Paper", () => {
  it.each([
    [5800, 2, 10400, 1200, 10],
    [4800, 2, 8600, 1000, 10],
    [4800, 4, 16300, 2900, 15],
  ])("%i per stuk, %i voor %i", (een, stuks, samen, cents, procent) => expect(besparing(een, stuks, samen)).toEqual({ cents, procent }));
  it("toont niets zonder korting", () => {
    expect(besparing(8500, 2, 17000)).toBeNull();
    expect(besparing(8500, 1, 8500)).toBeNull();
    expect(besparing(8500, 2, 18000)).toBeNull();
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

it("maakt een regel voor de winkelmand met de keuzes in volgorde", () => {
  expect(mandregel(VARIANTEN[1], [KLEUR, MAAT], "Jersey hoeslaken", "/foto.jpg")).toEqual({ productId: 1, variationId: 2500, qty: 1, name: "Jersey hoeslaken", variant: "Wit, 180", image: "/foto.jpg", priceCents: 2500, href: "/product/x" });
});

it("zet een kleur die al in de naam staat niet nog een keer in de mandregel", () => {
  const v = { productId: 1, variationId: 2, keuzes: { Kleur: "Groen", Vulling: "Donszacht" }, cents: 4200, voorraad: "op-voorraad" as const, href: "/", naam: "Sierkussen Groen" };
  const groepen = [
    { naam: "Kleur", soort: "fotos" as const, opties: [] },
    { naam: "Vulling", soort: "vakken" as const, opties: [] },
  ];
  expect(mandregel(v, groepen, "Sierkussen", null)).toMatchObject({ name: "Sierkussen Groen", variant: "Donszacht" });
});
