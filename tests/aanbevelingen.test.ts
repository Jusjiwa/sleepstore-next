import { describe, expect, it } from "vitest";
import { WINKEL_FAMILIES } from "@/config/structure";
import { aanbevelingen, aanbevelingRegel, AANBEVOLEN_FAMILIES, leesMaat } from "@/lib/catalog/aanbevelingen";
import { bouwWinkel } from "@/lib/catalog/winkel";
import { MOMENTOPNAME, product } from "./hulp/producten";

const LAKENSET = product(20559, [[1, { Maat: "160 x 200 cm" }, 89], [2, { Maat: "180 x 200 cm" }, 99]]);
const COOLING = product(20584, [[3, { Maat: "140 x 220 cm" }, 69], [4, { Maat: "200 x 220 cm" }, 89], [5, { Maat: "240 x 220 cm" }, 99]]);
const VEREN = product(23160, 48);
const winkel = bouwWinkel([LAKENSET, COOLING, VEREN]);
const mand = (productId: number, variationId = 0) => ({ productId, variationId });

describe("leesMaat", () => {
  it("leest enkele en dubbele maten, en niets anders", () => {
    expect(leesMaat("160/180 × 200 cm")).toEqual({ breedtes: [160, 180], lengtes: [200] });
    expect(leesMaat("200 x 200/220 cm")).toEqual({ breedtes: [200], lengtes: [200, 220] });
    expect(leesMaat("S-M")).toBeNull();
    expect(leesMaat(undefined)).toBeNull();
  });
});

describe("aanbevelingen in de winkelmand", () => {
  it("kent alleen families die bestaan", () => {
    const slugs = WINKEL_FAMILIES.map((f) => f.slug);
    for (const s of AANBEVOLEN_FAMILIES) expect(slugs).toContain(s);
  });

  it("kiest bij een lakenset het dekbed in de juiste maat", () => {
    // Matras 180 breed: dekbed 240 breed (bestaande maathulp). Matras 160: dekbed 200.
    const maat = (variatie: number) => aanbevelingen(winkel, [mand(20559, variatie)]).find((a) => a.to === 20584)?.variant?.variationId;
    expect(maat(2)).toBe(5);
    expect(maat(1)).toBe(4);
  });

  it("raadt geen overtrek aan bij een dekbed dat er geen nodig heeft", () => {
    const echt = bouwWinkel(MOMENTOPNAME);
    for (const sleutel of ["cryotex-cooling-dekbed", "deluxe-percale-dekbedset"]) {
      const p = echt.find((x) => x.sleutel === sleutel)!;
      for (const v of p.varianten) {
        const naar = aanbevelingen(echt, [mand(v.productId ?? 0, v.variationId ?? 0)]).map((a) => echt.find((x) => x.varianten.some((y) => y.productId === a.to))!.categorie);
        expect(naar.length, sleutel).toBeGreaterThan(0);
        expect(naar, sleutel).not.toContain("dekbedovertrekken");
      }
    }
  });

  it("laat de klant kiezen als de maat niet zeker is", () => {
    const a = aanbevelingen(winkel, [mand(20584, 4)]).find((x) => x.to === 20559)!;
    expect(a.varianten.map((v) => v.variationId)).toEqual([1]);
    expect(a.variant).toBeNull();
    expect(aanbevelingRegel(winkel, a)).toBeNull();
    expect(aanbevelingRegel(winkel, a, a.varianten[0])).toMatchObject({ productId: 20559, variationId: 1, qty: 1 });
  });

  it("toont niets als geen enkele maat past", () => {
    const w = bouwWinkel([LAKENSET, product(20584, [[3, { Maat: "140 x 220 cm" }, 69]])]);
    expect(aanbevelingen(w, [mand(20559, 2)])).toEqual([]);
  });

  it("raadt nooit aan wat al in de mand ligt, ook niet in een andere kleur of maat (QA bevinding 9)", () => {
    const echt = bouwWinkel(MOMENTOPNAME);
    for (const p of echt) {
      for (const v of p.varianten.filter((x) => x.productId)) {
        const zelfde = aanbevelingen(echt, [mand(v.productId!, v.variationId ?? 0)], 9).filter((a) => p.varianten.some((x) => x.productId === a.to));
        expect(zelfde, p.sleutel).toEqual([]);
      }
    }
  });

  it("toont nooit iets wat uitverkocht is, nageleverd wordt of al in de mand ligt", () => {
    const w = bouwWinkel([LAKENSET, product(20584, [[5, { Maat: "240 x 220 cm" }, 99, "outofstock"]]), product(23160, 48, { stockStatus: "onbackorder" })]);
    expect(aanbevelingen(w, [mand(20559, 2)])).toEqual([]);
    expect(aanbevelingen(winkel, [mand(20559, 2), mand(20584, 5), mand(23160)])).toEqual([]);
  });

  it("geeft niets bij een lege of onbekende mand", () => {
    expect(aanbevelingen(winkel, [])).toEqual([]);
    expect(aanbevelingen(winkel, [mand(999999, 1)])).toEqual([]);
  });

  it("beveelt ontwerpgegevens nooit aan", () => {
    const demo = bouwWinkel(MOMENTOPNAME, { ontwerp: true });
    for (const p of demo) for (const v of p.varianten) if (v.productId !== null) for (const a of aanbevelingen(demo, [mand(v.productId, v.variationId!)])) expect(Number.isInteger(a.to) && a.to > 0).toBe(true);
  });

  it("blijft binnen het maximum, zonder dubbele, en geeft bij dezelfde mand hetzelfde antwoord", () => {
    const echt = bouwWinkel(MOMENTOPNAME);
    for (const p of echt) for (const v of p.varianten) {
      const m = [mand(v.productId!, v.variationId!)];
      const a = aanbevelingen(echt, m);
      expect(a.length).toBeLessThanOrEqual(3);
      expect(new Set(a.map((x) => x.to)).size).toBe(a.length);
      expect(a.every((x) => x.from === v.productId && x.to !== v.productId)).toBe(true);
      expect(aanbevelingen(echt, m)).toEqual(a);
    }
  });
});
