// Eén koers, hele bedragen, en nooit afgeronde regels optellen.
import { afterEach, describe, expect, it } from "vitest";
import { bedragDelen, bedragKaart, bedragMand, bedragProduct, bespaarTekst, dollars, RATES, setRates, totaal } from "@/lib/money";

afterEach(() => setRates(RATES));

describe("weergave per plek", () => {
  it("toont SRD voorop en nooit dollarcenten", () => {
    expect(bedragKaart(8900)).toBe("3.471");
    expect(bedragProduct(8900)).toEqual({ srd: "3.471", usd: "$89" });
    expect(bedragMand(8900)).toBe("SRD 3.471 ($89)");
    expect(bedragDelen(8900)).toEqual({ srd: "SRD 3.471", usd: "($89)" });
    expect([dollars(1000), dollars(123456), dollars(8949), dollars(8950)]).toEqual(["$10", "$1,235", "$89", "$90"]);
    for (const c of [1, 99, 4801, 123450]) expect(bedragMand(c)).not.toMatch(/\$\d[\d,]*\.\d/);
  });

  it("volgt overal de ene ingestelde koers", () => {
    setRates({ srdPerUsd: 40, eurPerUsd: 0.9 });
    expect([bedragKaart(1000), bedragProduct(1000).srd, bedragMand(1000), totaal([{ priceCents: 1000, qty: 1 }]).srd]).toEqual(["400", "400", "SRD 400 ($10)", 400]);
  });

  it("noemt alleen een echte korting", () => {
    expect(bespaarTekst(1200, 10)).toBe("Bespaar SRD 468 (10%)");
    expect(bespaarTekst(0, 0)).toBeNull();
  });
});

describe("totaal", () => {
  it("telt eerst dollars op en rekent één keer om", () => {
    const koers = { srdPerUsd: 38.05, eurPerUsd: 0.92 };
    // Per stuk: $13 is SRD 494,65, afgerond 495. Drie keer 495 zou 1.485 zijn; goed is 1.484 (1.483,95).
    expect(totaal([{ priceCents: 1300, qty: 3 }], 0, koers).srd).toBe(1484);
    expect(totaal([{ priceCents: 1300, qty: 1 }], 0, koers).srd * 3).toBe(1485);
  });

  it("neemt de bezorgkosten mee vóór het omrekenen", () => {
    expect(totaal([{ priceCents: 12900, qty: 1 }, { priceCents: 4800, qty: 2 }], 1000)).toMatchObject({ usdCents: 23500, srd: 9165 });
    expect(totaal([])).toMatchObject({ usdCents: 0, srd: 0, eur: 0 });
  });
});
