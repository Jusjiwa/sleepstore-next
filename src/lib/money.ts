// Geldlogica. USD is leidend en wordt altijd als hele centen (integer) verwerkt.
// SRD/EUR volgen de Piralco plugin "Woo SRD Display & Notes" v2.2.0: PHP round(usd * koers, 0),
// dus hele valutaeenheden, exact halve bedragen naar boven. Integer rekenwerk in plaats van floats,
// zodat er geen IEEE 754 afwijkingen kunnen ontstaan (zie tests/money.test.ts).

/** Koersen: hoeveel SRD en hoeveel EUR voor één USD. */
export type Rates = { srdPerUsd: number; eurPerUsd: number };

/**
 * Ingebouwde koersen. De echte koersen komen uit de winkel (module Koersen van SleepStore Core, zie
 * lib/server/winkelbedragen.ts). Deze gelden in de demo, op een preview en in tests, en in de winkel alleen voor de weergave zolang
 * er nog nooit een koers binnenkwam. Een bestelling rekent er nooit mee. Niet de oudere plugin fallbacks 38,05 / 0,85. EUR is 0,92 sinds 21 november 2026 (eigenaar); daarvoor 0,89.
 */
export const RATES: Rates = { srdPerUsd: 39, eurPerUsd: 0.92 };

// ponytail: één set koersen per proces in plaats van een React context, zodat de tientallen plekken die een bedrag
// tonen niet elk een koers hoeven door te geven. Dat kan omdat de koers voor iedereen gelijk is. In server
// componenten zet koersVoorWeergave() hem; client componenten hebben een eigen kopie, die zet <Koers> (lib/catalog/Koers.tsx). Afrekenen geeft de koers altijd zelf mee. Maak er een
// context van als koersen ooit per bezoeker verschillen.
let current: Rates = RATES;
export const setRates = (rates: Rates) => void (current = rates);

/**
 * Leest koersen zoals de winkel ze opgeeft. Null bij twijfel: geen getal, buiten bereik, of meer dan twee decimalen
 * (het veld in de winkel gaat per 0,01; met meer decimalen is de berekening in hele centen hieronder niet meer exact).
 */
export function parseRates(srd: unknown, eur: unknown): Rates | null {
  const read = (v: unknown) => {
    const n = typeof v === "number" || (typeof v === "string" && v.trim() !== "") ? Number(v) : NaN;
    return Number.isFinite(n) && n >= 0.01 && n <= 100_000 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6 ? Math.round(n * 100) / 100 : null;
  };
  const srdPerUsd = read(srd);
  const eurPerUsd = read(eur);
  return srdPerUsd === null || eurPerUsd === null ? null : { srdPerUsd, eurPerUsd };
}

function assertCents(cents: number) {
  if (!Number.isSafeInteger(cents) || cents < 0) throw new RangeError(`Ongeldig USD bedrag in centen: ${cents}`);
}

/** round(usd * koers, 0) in hele getallen: centen maal de koers in honderdsten, een half naar boven. */
function convert(cents: number, rate: number): number {
  assertCents(cents);
  return Math.floor((cents * Math.round(rate * 100) + 5000) / 10000);
}

/** round(usd * koers, 0): eenmaal toepassen op het definitieve USD ordertotaal. Zonder koers: de koers van de winkel. */
export const usdCentsToSrd = (cents: number, rates: Rates = current): number => convert(cents, rates.srdPerUsd);

/** round(usd * koers, 0): eenmaal toepassen op het definitieve USD ordertotaal. Zonder koers: de koers van de winkel. */
export const usdCentsToEur = (cents: number, rates: Rates = current): number => convert(cents, rates.eurPerUsd);

/** Zet een WooCommerce bedrag ("334.00") strikt om naar centen. Geeft null bij twijfel. */
export function parseUsdToCents(value: unknown): number | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

/** Centen naar WooCommerce/Meta notatie: "334.00". */
export function centsToDecimalString(cents: number): string {
  assertCents(cents);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;
}

const group = (n: number, sep: string) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

/** "$149" voor hele bedragen, "$149.50" anders. exact=true dwingt altijd twee decimalen af ("$149.00"). */
export function formatUsd(cents: number, exact = false): string {
  assertCents(cents);
  const whole = group(Math.floor(cents / 100), ",");
  const rest = cents % 100;
  return rest === 0 && !exact ? `$${whole}` : `$${whole}.${String(rest).padStart(2, "0")}`;
}
export const formatSrd = (srd: number) => `SRD ${group(srd, ".")}`;
export const formatEur = (eur: number) => `€${group(eur, ".")}`;

/** "$149 · SRD 5.811": de dollarprijs met het SRD bedrag erachter (één keer omgerekend vanaf dit USD bedrag). */
export const formatUsdSrd = (cents: number, exact = false) => `${formatUsd(cents, exact)} · ${formatSrd(usdCentsToSrd(cents))}`;

/** Alle drie de bedragen voor één definitief USD totaal. */
export const allCurrencies = (usdCents: number, rates?: Rates) => ({ usdCents, srd: usdCentsToSrd(usdCents, rates), eur: usdCentsToEur(usdCents, rates) });

// ---- Weergave per plek (eigenaar: overal SRD voorop, nooit dollarcenten, nergens "vanaf") ----

/** Hele dollars: "$89". Een prijs met centen komt in de winkel niet voor; zou hij er toch zijn, dan ronden we af. */
export const dollars = (cents: number): string => formatUsd(Math.round((assertCents(cents), cents) / 100) * 100);

/** Een SRD bedrag dat al omgerekend is (CardProduct.prijsSrd), zonder de munt: "3.471". */
export const srdGetal = (srd: number): string => group(srd, ".");

/** Kaart, slider en overzicht: alleen het SRD bedrag, "3.471". */
export const bedragKaart = (cents: number, rates?: Rates): string => srdGetal(usdCentsToSrd(cents, rates));

/** Productpagina: het SRD bedrag groot met de dollarprijs klein ernaast. */
export const bedragProduct = (cents: number, rates?: Rates): { srd: string; usd: string } => ({ srd: bedragKaart(cents, rates), usd: dollars(cents) });

/** Winkelmand, afrekenen en lopende tekst: "SRD 3.471 ($89)". */
export const bedragMand = (cents: number, rates?: Rates): string => Object.values(bedragDelen(cents, rates)).join(" ");

/** "SRD 3.471" en "($89)" los, waar het tweede deel kleiner en grijs is. */
export const bedragDelen = (cents: number, rates?: Rates): { srd: string; usd: string } => ({ srd: formatSrd(usdCentsToSrd(cents, rates)), usd: `(${dollars(cents)})` });

/** In het aantalvakje bij kussens: "Bespaar SRD 468 (10%)". null als er geen korting is. */
export const bespaarTekst = (bespaarCents: number, procent: number, rates?: Rates): string | null => (bespaarCents > 0 && procent > 0 ? `Bespaar ${formatSrd(usdCentsToSrd(bespaarCents, rates))} (${procent}%)` : null);

/** Totaal van een bestelling: eerst alle dollars optellen, daarna één keer omrekenen. Nooit afgeronde SRD regels optellen. */
export function totaal(regels: { priceCents: number; qty: number }[], bezorgkostenCents = 0, rates?: Rates) {
  return allCurrencies(regels.reduce((n, r) => n + r.priceCents * r.qty, bezorgkostenCents), rates);
}
