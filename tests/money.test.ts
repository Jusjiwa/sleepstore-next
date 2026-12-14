import { describe, expect, it } from "vitest";
import { RATES, allCurrencies, centsToDecimalString, formatEur, formatSrd, formatUsd, formatUsdSrd, parseRates, parseUsdToCents, setRates, usdCentsToEur, usdCentsToSrd } from "@/lib/money";

/**
 * Referentie: PHP round($usd * $koers, 0) zoals de Piralco plugin het doet, nagebootst met floats.
 * PHP rondt positieve halve waarden naar boven af en corrigeert representatiefouten (pre-rounding op 15
 * significante cijfers), zodat 44.5 ook 45 wordt wanneer de float net onder de helft uitkomt.
 */
const phpRound = (usd: number, rate: number) => Math.round(Number((usd * rate).toPrecision(15)));

describe("USD naar SRD en EUR (PHP round compatibel)", () => {
  it("geeft exact de definitieve tabelprijzen", () => {
    const table: [number, number, number][] = [
      [129, 5031, 119],
      [149, 5811, 137],
      [48, 1872, 44],
      [89, 3471, 82],
      [99, 3861, 91],
      [109, 4251, 100],
      [50, 1950, 46],
      [100, 3900, 92],
      [150, 5850, 138],
    ];
    for (const [usd, srd, eur] of table) {
      expect(usdCentsToSrd(usd * 100), `SRD voor $${usd}`).toBe(srd);
      expect(usdCentsToEur(usd * 100), `EUR voor $${usd}`).toBe(eur);
    }
  });

  it("rondt exact halve bedragen naar boven af", () => {
    expect(usdCentsToEur(1250)).toBe(12); // 11,5
    expect(usdCentsToEur(3750)).toBe(35); // 34,5
    expect(usdCentsToSrd(50)).toBe(20); // 19,5
    expect(usdCentsToSrd(1)).toBe(0); // 0,39
    expect(usdCentsToSrd(2)).toBe(1); // 0,78
  });

  it("rekent het voorbeeld combinatietotaal eenmalig om, niet per product opgeteld", () => {
    const total = 12900 + 8900 + 2 * 4800;
    expect(allCurrencies(total)).toEqual({ usdCents: 31400, srd: 12246, eur: 289 });
    // Twee dekbedsets van $129: samen €237. Optellen van de afgeronde productprijs (€119) zou €238 geven en is dus fout.
    expect(usdCentsToEur(2 * 12900)).toBe(237);
    expect(119 + 119).toBe(238);
  });

  it("komt voor elk bedrag tot $3.000,00 overeen met PHP round, inclusief IEEE 754 grensgevallen", () => {
    for (let cents = 0; cents <= 300000; cents++) {
      const usd = cents / 100;
      if (usdCentsToSrd(cents) !== phpRound(usd, 39)) throw new Error(`SRD wijkt af bij ${cents} centen`);
      if (usdCentsToEur(cents) !== phpRound(usd, 0.92)) throw new Error(`EUR wijkt af bij ${cents} centen`);
    }
  });

  it("is juist waar naïeve float afronding fout gaat", () => {
    // 12,50 * 0,92 = 11,5 en 0,50 * 39 = 19,5: beide exact; Math.round op de ruwe float kan ernaast zitten.
    const naive = (cents: number) => Math.round((cents / 100) * 0.92);
    const differing = [];
    for (let cents = 0; cents <= 300000; cents++) if (naive(cents) !== usdCentsToEur(cents)) differing.push(cents);
    // Elk verschil moet een exact half geval zijn waarin onze integer berekening naar boven afrondt.
    for (const cents of differing) expect((cents * 92) % 10000).toBe(5000);
  });

  it("weigert ongeldige bedragen", () => {
    expect(() => usdCentsToSrd(-1)).toThrow();
    expect(() => usdCentsToEur(1.5)).toThrow();
    expect(() => usdCentsToSrd(Number.NaN)).toThrow();
  });
});

describe("koersen uit de winkel", () => {
  it("rekent met een andere koers op dezelfde manier: PHP round, voor elk bedrag tot $1.000,00", () => {
    const rates = { srdPerUsd: 38.55, eurPerUsd: 0.87 };
    for (let cents = 0; cents <= 100000; cents++) {
      const usd = cents / 100;
      if (usdCentsToSrd(cents, rates) !== phpRound(usd, 38.55)) throw new Error(`SRD wijkt af bij ${cents} centen`);
      if (usdCentsToEur(cents, rates) !== phpRound(usd, 0.87)) throw new Error(`EUR wijkt af bij ${cents} centen`);
    }
  });

  it("de interface gebruikt de koers die de winkel opgeeft, tot hij weer wordt gezet", () => {
    try {
      setRates({ srdPerUsd: 40, eurPerUsd: 0.9 });
      expect(formatUsdSrd(12900)).toBe("$129 · SRD 5.160");
      expect(allCurrencies(10000)).toEqual({ usdCents: 10000, srd: 4000, eur: 90 });
      // Een uitdrukkelijk meegegeven koers gaat voor (afrekenen, betaalpagina).
      expect(allCurrencies(10000, RATES)).toEqual({ usdCents: 10000, srd: 3900, eur: 92 });
    } finally {
      setRates(RATES);
    }
    expect(formatUsdSrd(12900)).toBe("$129 · SRD 5.031");
  });

  it("leest alleen koersen die kloppen: een getal, binnen bereik, hooguit twee decimalen", () => {
    expect(parseRates(39, 0.92)).toEqual({ srdPerUsd: 39, eurPerUsd: 0.92 });
    expect(parseRates("38.05", "0.85")).toEqual({ srdPerUsd: 38.05, eurPerUsd: 0.85 });
    for (const bad of [0, -1, "", "abc", null, undefined, true, NaN, Infinity, 38.055, 1_000_000]) {
      expect(parseRates(bad, 0.92), `SRD ${String(bad)}`).toBeNull();
      expect(parseRates(39, bad), `EUR ${String(bad)}`).toBeNull();
    }
  });
});

describe("WooCommerce bedragen en weergave", () => {
  it("zet Woo totalen strikt om naar centen", () => {
    expect(parseUsdToCents("334.00")).toBe(33400);
    expect(parseUsdToCents("334")).toBe(33400);
    expect(parseUsdToCents("0.5")).toBe(50);
    expect(parseUsdToCents("10.05")).toBe(1005);
    expect(parseUsdToCents(149)).toBe(14900);
    for (const bad of ["", "abc", "-5.00", "1,000.00", "10.005", "1e3", null, undefined, {}]) expect(parseUsdToCents(bad)).toBeNull();
  });

  it("formatteert USD met twee decimalen, SRD en EUR zonder centen", () => {
    expect(formatUsd(14900)).toBe("$149");
    expect(formatUsd(14950)).toBe("$149.50");
    expect(formatUsd(33400, true)).toBe("$334.00");
    expect(formatUsd(123456700, true)).toBe("$1,234,567.00");
    expect(formatSrd(13026)).toBe("SRD 13.026");
    expect(formatSrd(999)).toBe("SRD 999");
    expect(formatEur(297)).toBe("€297");
    expect(centsToDecimalString(33400)).toBe("334.00");
    expect(centsToDecimalString(5)).toBe("0.05");
  });
});
