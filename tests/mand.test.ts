import { describe, expect, it } from "vitest";
import type { CartLine } from "@/lib/cart";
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
