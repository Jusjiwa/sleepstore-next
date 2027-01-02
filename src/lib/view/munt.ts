// De drie munten waarin iemand kan overmaken. De bedragen komen uit één dollartotaal (lib/money allCurrencies) of, na het
// bestellen, van de server; hier alleen hoe ze eruitzien. Overmaken moet kloppen tot op de cent, dus een dollarbedrag met
// centen staat er hier wel helemaal.
import { allCurrencies, bedragDelen, dollars, formatEur, formatSrd, formatUsd, type Rates } from "@/lib/money";

export const MUNTEN = ["SRD", "USD", "EUR"] as const;
export type Munt = (typeof MUNTEN)[number];
export interface Bedragen {
  usdCents: number;
  /** null: er is geen betrouwbare koers. De munt staat er dan niet bij. */
  srd: number | null;
  eur: number | null;
}

/** De munten waarin dit bedrag te betalen is. Dollar kan altijd. */
export const muntenVan = (b: Bedragen): Munt[] => MUNTEN.filter((m) => m === "USD" || b[m === "SRD" ? "srd" : "eur"] !== null);

/** "SRD 4.836", "$124", "€115". Zonder koers voor die munt: het bedrag in dollars. */
export function inMunt(munt: Munt, b: Bedragen): string {
  if (munt === "SRD" && b.srd !== null) return formatSrd(b.srd);
  if (munt === "EUR" && b.eur !== null) return formatEur(b.eur);
  return formatUsd(b.usdCents);
}

/** Onder de naam van de munt: "4.836", "$124", "€115". */
export const onderMunt = (munt: Munt, b: Bedragen): string => inMunt(munt, b).replace("SRD ", "");

/** Een bedrag in twee delen: "SRD 975" en "($25)". usd is leeg als srd al het dollarbedrag is. */
export type Reken = (cents: number) => { srd: string; usd: string };

/** Met de koers van de winkel. null: geen koers, dan alleen dollars. */
export const metKoers = (koers: Rates | null): Reken => (cents) => (koers ? bedragDelen(cents, koers) : { srd: dollars(cents), usd: "" });

/** Eén dollartotaal in drie munten, één keer omgerekend. Zonder koers alleen dollars. */
export const inMunten = (usdCents: number, koers: Rates | null): Bedragen => (koers ? allCurrencies(usdCents, koers) : { usdCents, srd: null, eur: null });

/**
 * Regels van een geplaatste bestelling: in dezelfde verhouding als het totaal dat de server geeft, want de koers van de bestelling
 * staat vast en kan anders zijn dan die van vandaag.
 */
export const alsTotaal =
  (b: Bedragen): Reken =>
  (cents) =>
    b.srd === null || b.usdCents === 0 ? { srd: dollars(cents), usd: "" } : { srd: formatSrd(Math.round((cents * b.srd) / b.usdCents)), usd: `(${dollars(cents)})` };
