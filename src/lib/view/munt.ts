// De drie munten waarin iemand kan overmaken. De bedragen komen uit één dollartotaal (lib/money allCurrencies) of, na het
// bestellen, van de server; hier alleen hoe ze eruitzien. Overmaken moet kloppen tot op de cent, dus een dollarbedrag met
// centen staat er hier wel helemaal.
import { formatEur, formatSrd, formatUsd } from "@/lib/money";

export const MUNTEN = ["SRD", "USD", "EUR"] as const;
export type Munt = (typeof MUNTEN)[number];
export interface Bedragen {
  usdCents: number;
  srd: number;
  eur: number;
}

/** "SRD 4.836", "$124", "€115" */
export const inMunt = (munt: Munt, b: Bedragen): string => ({ SRD: () => formatSrd(b.srd), USD: () => formatUsd(b.usdCents), EUR: () => formatEur(b.eur) })[munt]();

/** Onder de naam van de munt: "4.836", "$124", "€115". */
export const onderMunt = (munt: Munt, b: Bedragen): string => inMunt(munt, b).replace("SRD ", "");

/** Wat er op het klembord komt: alleen cijfers, want daar vraagt een bankapp om. "4836", "124" of "9.90". */
export const teKopieren = (munt: Munt, b: Bedragen): string => ({ SRD: String(b.srd), USD: formatUsd(b.usdCents).replace(/[$,]/g, ""), EUR: String(b.eur) })[munt];
