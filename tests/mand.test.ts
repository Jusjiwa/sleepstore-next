import { describe, expect, it } from "vitest";
import { addLines, parseStoredCart, repriceLines, type CartLine } from "@/lib/cart";
import { bouwWinkel } from "@/lib/catalog/winkel";
import { recoVan } from "@/lib/reco";
import { leesMand, mandinfo } from "@/lib/view/mandinfo";
import { product } from "./hulp/producten";
import { erbij } from "@/lib/view/toegevoegd";

const regel = (productId: number, qty: number): CartLine => ({ productId, variationId: 0, qty, name: "x", variant: "", image: null, priceCents: 100, href: "/" });

describe("wat er bij kwam in de mand", () => {
  it("geeft een nieuwe regel en alleen het extra aantal van een bestaande", () => {
    expect(erbij([regel(1, 2)], [regel(1, 3), regel(2, 2)])).toEqual([regel(1, 1), regel(2, 2)]);
  });
  it("geeft niets bij minder of hetzelfde", () => {
    expect(erbij([regel(1, 2), regel(2, 1)], [regel(1, 1)])).toEqual([]);
    expect(erbij([regel(1, 20)], [regel(1, 20)])).toEqual([]);
  });
});

describe("prijs van een bewaarde mand", () => {
  it("volgt de winkel, en geeft dezelfde lijst terug als er niets verandert", () => {
    const mand = [regel(1, 2), regel(2, 1)];
    expect(repriceLines(mand, { "1:0": 100 })).toBe(mand);
    expect(repriceLines(mand, { "2:0": 250 }).map((l) => l.priceCents)).toEqual([100, 250]);
  });
  it("neemt bij nog een keer toevoegen de nieuwste prijs, en houdt de eerste herkomst", () => {
    expect(addLines([{ ...regel(1, 1), reco: "cart:5" }], [{ ...regel(1, 1), priceCents: 90, reco: "product:6" }])).toEqual([{ ...regel(1, 2), priceCents: 90, reco: "cart:5" }]);
  });
});

describe("een bewaarde mand teruglezen", () => {
  const lees = (deel: object) => parseStoredCart(JSON.stringify([{ ...regel(1, 1), href: "/product/a?maat=1", ...deel }]));
  it("neemt alleen een adres van een product aan", () => {
    expect(lees({})).toHaveLength(1);
    for (const href of ["/", "//kwaad.test", "https://kwaad.test/product/a", "javascript:alert(1)", "/account"]) expect(lees({ href }), href).toEqual([]);
  });
  it("houdt een eigen foto of een foto uit de mediabibliotheek, en laat een andere weg zonder de regel te verliezen", () => {
    for (const image of ["/products/a.png", "https://sleepstore.sr/wp-content/uploads/2026/01/a.jpg", "https://test.winkel.sr/map/wp-content/uploads/a.jpg"]) expect(lees({ image })[0].image).toBe(image);
    for (const image of ["//kwaad.test/a.png", "https://kwaad.test/a.png", "http://sleepstore.sr/wp-content/uploads/a.jpg", "data:x", "https://kwaad.test/?/wp-content/uploads/"]) expect(lees({ image })[0].image, image).toBeNull();
  });
});

describe("wat de winkel over de mand weet", () => {
  const winkel = bouwWinkel([product(20559, [[1, { Maat: "160 x 200 cm" }, 89], [2, { Maat: "180 x 200 cm" }, 99]]), product(20584, [[3, { Maat: "140 x 220 cm" }, 69], [4, { Maat: "200 x 220 cm" }, 89], [5, { Maat: "240 x 220 cm" }, 99]]), product(23160, 48)]);
  it("leest alleen geldige stukken uit het adres", () => {
    expect(leesMand("20559:2,x,-1:0,23160:0,0:1,1:1:1")).toEqual([{ productId: 20559, variationId: 2 }, { productId: 23160, variationId: 0 }]);
    expect(leesMand("")).toEqual([]);
    expect(leesMand(Array(99).fill("1:1").join(","))).toHaveLength(30);
  });
  it("geeft de prijs van nu en niets over een onbekend product", () => {
    expect(mandinfo(winkel, [{ productId: 20559, variationId: 2 }, { productId: 9, variationId: 9 }]).regels).toEqual({ "20559:2": { cents: 9900 } });
  });
  it("geeft aanraders met hun herkomst, klaar voor de mand", () => {
    const { aanraders } = mandinfo(winkel, [{ productId: 20559, variationId: 2 }]);
    expect(aanraders.length).toBeGreaterThan(0);
    for (const a of aanraders) {
      expect(a.van).toBe(20559);
      const regels = a.mandregel ? [a.mandregel] : (a.maten ?? []).map((m) => m.regel);
      expect(regels.length).toBeGreaterThan(0);
      for (const r of regels) {
        expect(r.reco).toBe("cart:20559");
        expect(recoVan(r)).toEqual({ type: "added", place: "cart", from: 20559, to: a.naar });
      }
    }
  });
});
