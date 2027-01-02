// Eén koers, hele bedragen, en nooit afgeronde regels optellen.
import { afterEach, describe, expect, it } from "vitest";
import { bedragDelen, bedragKaart, bedragMand, dollars, kortingTekst, RATES, setRates, allCurrencies } from "@/lib/money";

afterEach(() => setRates(RATES));

describe("weergave per plek", () => {
  it("toont SRD voorop en nooit dollarcenten", () => {
    expect(bedragKaart(8900)).toBe("3.471");
    expect(bedragMand(8900)).toBe("SRD 3.471 ($89)");
    expect(bedragDelen(8900)).toEqual({ srd: "SRD 3.471", usd: "($89)" });
    expect([dollars(1000), dollars(123456), dollars(8949), dollars(8950)]).toEqual(["$10", "$1,235", "$89", "$90"]);
    for (const c of [1, 99, 4801, 123450]) expect(bedragMand(c)).not.toMatch(/\$\d[\d,]*\.\d/);
  });

  it("volgt overal de ene ingestelde koers", () => {
    setRates({ srdPerUsd: 40, eurPerUsd: 0.9 });
    expect([bedragKaart(1000), bedragMand(1000), allCurrencies(1000).srd]).toEqual(["400", "SRD 400 ($10)", 400]);
  });

  it("noemt alleen een echte korting", () => {
    expect([1200, 500, 1900].map((c) => kortingTekst(c))).toEqual(["SRD 468 korting", "SRD 195 korting", "SRD 741 korting"]);
    expect(kortingTekst(0)).toBeNull();
  });
});

describe("totaal", () => {
  it("telt eerst dollars op en rekent één keer om", () => {
    const koers = { srdPerUsd: 38.05, eurPerUsd: 0.92 };
    // Per stuk: $13 is SRD 494,65, afgerond 495. Drie keer 495 zou 1.485 zijn; goed is 1.484 (1.483,95).
    expect(allCurrencies(3 * 1300, koers).srd).toBe(1484);
    expect(allCurrencies(1300, koers).srd * 3).toBe(1485);
  });
});
