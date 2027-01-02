// Controle van het afrekenformulier in de browser. De server controleert alles opnieuw. Getest in tests/betalen.test.ts.
// Wat spaarpunten waard zijn staat in lib/checkout-regels.ts (maxPoints, pointsDiscountCents).
import type { CheckoutErrorCode, CheckoutResponse } from "@/lib/checkout-schema";
import { lineKey } from "@/lib/cart";
import { phoneProblem } from "@/lib/phone";

export interface Gegevens {
  voornaam: string;
  achternaam: string;
  telefoon: string;
  email: string;
}
export type Fouten = Partial<Record<keyof Gegevens | "straat", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STRAAT = "Vul je straat en huisnummer in.";

export const veldFout: Record<keyof Gegevens, (waarde: string) => string | undefined> = {
  voornaam: (w) => (w.trim() ? undefined : "Vul je voornaam in."),
  achternaam: (w) => (w.trim() ? undefined : "Vul je achternaam in."),
  telefoon: (w) => phoneProblem(w) ?? undefined,
  email: (w) => (EMAIL.test(w.trim()) ? undefined : "Vul een geldig e-mailadres in."),
};
/** Zelfde ondergrens als de server: drie tekens. */
export const straatFout = (w: string) => (w.trim().length >= 3 ? undefined : STRAAT);

export function controleer(gegevens: Gegevens, straat: string | null): Fouten {
  const fouten: Fouten = {};
  for (const veld of Object.keys(veldFout) as (keyof Gegevens)[]) {
    const fout = veldFout[veld](gegevens[veld]);
    if (fout) fouten[veld] = fout;
  }
  const fout = straat === null ? undefined : straatFout(straat);
  if (fout) fouten.straat = fout;
  return fouten;
}

/** Waarom het bestellen niet doorging, klaar om te tonen. De invoer en de mand blijven altijd staan. */
export interface Tegenslag {
  soort: CheckoutErrorCode | "geen_antwoord";
  tekst: string;
  velden?: Fouten;
  /** Het nieuwe totaal in dollarcenten. De klant drukt zelf opnieuw op bestellen. */
  totaalCents?: number;
  /** De prijs per stuk van nu, per regel (lineKey). */
  prijzen?: Record<string, number>;
  /** Hoeveel punten er nu nog kunnen; 0 is geen. */
  punten?: number;
  /** Het ligt aan iets in de mand: bied aan om die te wijzigen. */
  mand?: true;
  /** De regel in de mand waar het om gaat (lineKey), als dat bekend is. */
  regel?: string;
  /** Adres van de bestelling die al bestaat. */
  bestelling?: string;
}

const VELDEN: Record<string, keyof Fouten> = { "customer.firstName": "voornaam", "customer.lastName": "achternaam", "customer.phone": "telefoon", "customer.email": "email", "fulfilment.street": "straat" };
/** Alleen een adres op deze site, op het betaalscherm. */
export const betaaladres = (adres: string | undefined): string | undefined => (adres && /^\/bestelling\/\d+\?/.test(adres) ? adres : undefined);

/** Vertaalt het antwoord van POST /api/checkout naar wat het scherm laat zien. */
export function tegenslag(r: Extract<CheckoutResponse, { ok: false }>, regels: { productId: number; variationId: number; name: string }[]): Tegenslag {
  const velden: Fouten = {};
  for (const [naam, fout] of Object.entries(r.fields ?? {})) if (VELDEN[naam]) velden[VELDEN[naam]] = fout;
  const wat = r.fields?.lines;
  // Live is het de regel zelf ("7431:7434"); de demo geeft de naam, die met onze korte naam begint.
  const regel = wat ? regels.find((l) => lineKey(l) === wat || wat.toLowerCase().startsWith(l.name.toLowerCase())) : undefined;
  return {
    soort: r.code,
    tekst: r.code === "out_of_stock" && regel ? `${regel.name} is niet (genoeg) op voorraad. Pas je winkelmand aan.` : r.message,
    ...(Object.keys(velden).length ? { velden } : {}),
    ...(typeof r.newTotalCents === "number" ? { totaalCents: r.newTotalCents } : {}),
    ...(r.prices ? { prijzen: r.prices } : {}),
    ...(r.code === "points_changed" ? { punten: r.usePoints ?? 0 } : {}),
    ...(wat ? { mand: true as const } : {}),
    ...(regel ? { regel: lineKey(regel) } : {}),
    ...(betaaladres(r.redirect) ? { bestelling: r.redirect } : {}),
  };
}
