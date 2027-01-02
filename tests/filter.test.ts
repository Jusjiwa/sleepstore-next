import { describe, expect, it } from "vitest";
import { adresWoord, leesAdres, maakAdres, pasToe, type FilterProduct } from "@/lib/view/filter";

const p = (slug: string, srd: number | null, soort: string, combinaties: [string, string][], nieuw: number) => ({ product: { slug, prijsSrd: srd }, soort, nieuw, combinaties: combinaties.map(([maat, kleur]) => ({ maat, kleur })) }) as unknown as FilterProduct;
const LIJST = [p("a", 507, "Jersey", [["160/180 × 200 cm", "Wit"], ["140 × 200 cm", "Paars"]], 1), p("b", 2067, "Double jersey", [["160/180 × 200 cm", "Rood"]], 3), p("c", null, "Percale", [], 2)];
const OPTIES = { maat: ["140 × 200 cm", "160/180 × 200 cm"], kleur: ["Wit", "Paars", "Rood"], soort: ["Jersey", "Double jersey", "Percale"] };
const NIETS = { maat: [], kleur: [], soort: [] };
const slugs = (l: FilterProduct[]) => l.map((x) => x.product.slug).join("");

describe("filters in het adres", () => {
  it("maakt korte woorden", () => {
    expect(adresWoord("160/180 × 200 cm")).toBe("160-180x200");
    expect(adresWoord("Crème Jacquard")).toBe("creme-jacquard");
  });
  it("leest terug wat het schrijft en laat andere delen staan", () => {
    const keuze = { ...NIETS, maat: ["140 × 200 cm", "160/180 × 200 cm"], soort: ["Double jersey"] };
    const adres = maakAdres(keuze, "prijs-op", new URLSearchParams("utm_source=meta"));
    expect(adres).toBe("?utm_source=meta&maat=140x200,160-180x200&soort=double-jersey&sorteer=prijs-op");
    expect(leesAdres(new URLSearchParams(adres), OPTIES)).toEqual({ keuze, sortering: "prijs-op" });
  });
  it("negeert onbekende waarden en maakt een leeg adres leeg", () => {
    expect(leesAdres(new URLSearchParams("maat=999,<script>&sorteer=x"), OPTIES)).toEqual({ keuze: NIETS, sortering: "aanbevolen" });
    expect(maakAdres(NIETS, "aanbevolen", new URLSearchParams("maat=140x200"))).toBe("");
  });
});

describe("pasToe", () => {
  it("toont alleen wat in die maat en kleur samen bestaat", () => {
    expect(slugs(pasToe(LIJST, { ...NIETS, kleur: ["Paars"] }, "aanbevolen"))).toBe("a");
    expect(slugs(pasToe(LIJST, { ...NIETS, kleur: ["Paars"], maat: ["160/180 × 200 cm"] }, "aanbevolen"))).toBe("");
    expect(slugs(pasToe(LIJST, { ...NIETS, maat: ["160/180 × 200 cm"] }, "aanbevolen"))).toBe("ab");
  });
  it("sorteert, met een onbekende prijs altijd achteraan", () => {
    expect(slugs(pasToe(LIJST, NIETS, "prijs-op"))).toBe("abc");
    expect(slugs(pasToe(LIJST, NIETS, "prijs-af"))).toBe("bac");
    expect(slugs(pasToe(LIJST, NIETS, "nieuwste"))).toBe("bca");
    expect(slugs(LIJST)).toBe("abc");
  });
});
