// De rekenregels van het koopdeel: welke variant hoort bij een keuze, welke prijs hoort erbij en wat is uitverkocht.
// Zuiver en zonder scherm, getest in tests/koop.test.ts. Bedragen zijn hele dollarcenten.
import type { CartLine } from "@/lib/cart";
import type { SizeRow } from "@/lib/size-match";
import type { Beeld, CardProduct, Kleur } from "./types";

export interface Variant {
  productId: number;
  /** 0 bij een product zonder varianten. */
  variationId: number;
  /** Per keuzegroep de waarde: { Kleur: "Wit", Maat: "160/180 × 200 cm" }. Leeg bij een product zonder keuze. */
  keuzes: Record<string, string>;
  cents: number;
  voorraad: CardProduct["voorraad"];
  /** Eigen foto van deze variant: wordt de eerste foto in de galerij. */
  foto?: string;
  href: string;
  /** Eigen naam als elke kleur zo heet: "Sierkussen Groen". Anders geldt de naam van het product. */
  naam?: string;
}

interface Groep {
  /** Sleutel in Variant.keuzes, en het label boven de keuze: "Kleur", "Maat", "Aantal". */
  naam: string;
}
/** Ronde bolletjes: effen kleuren van klein textiel (hoeslaken, kussensloop). */
export interface BolletjesGroep extends Groep {
  soort: "bolletjes";
  opties: Kleur[];
}
/** Fototegels. naamOnder: de naam staat in de tegel (lakenset); anders alleen de foto, vier per rij (sierkussen). */
export interface FotoGroep extends Groep {
  soort: "fotos";
  naamOnder?: boolean;
  opties: { naam: string; beeld: Beeld | null }[];
}
/** Keuzelijst. Alleen bij maten. */
export interface LijstGroep extends Groep {
  soort: "lijst";
  opties: { naam: string }[];
  /** true: er is niets vooraf gekozen en de lijst toont "Kies je maat" (hoeslaken, besluit Justin). */
  eerstKiezen?: boolean;
  /** Regels voor de Maathulp; zonder regels geen link. */
  hulp?: SizeRow[];
}
/** Vakken onder elkaar met foto, prijs en het kortingsvakje (alleen kussens). */
export interface AantalGroep extends Groep {
  soort: "aantal";
  opties: { naam: string; stuks: number; beeld: Beeld | null }[];
}
/** Vakken naast elkaar met een prijs: de vulling van een sierkussen, of de waarde van een gift voucher (alleen prijs). */
export interface VakkenGroep extends Groep {
  soort: "vakken";
  opties: { naam: string; alleenPrijs?: boolean }[];
  uitleg?: string;
}
export type KeuzeGroep = BolletjesGroep | FotoGroep | LijstGroep | AantalGroep | VakkenGroep;

export type Keuze = Record<string, string>;

const past = (v: Variant, keuze: Keuze) => Object.entries(keuze).every(([groep, waarde]) => v.keuzes[groep] === waarde);
const weg = (v: Variant) => v.voorraad === "uitverkocht";

/** De variant die precies bij de keuze hoort, of null zolang er nog iets te kiezen is. */
export function gekozen(varianten: Variant[], keuze: Keuze): Variant | null {
  const passend = varianten.filter((v) => past(v, keuze));
  return passend.length === 1 && Object.keys(passend[0].keuzes).every((g) => g in keuze) ? passend[0] : null;
}

/**
 * De laagste prijs die nog bij deze keuze past: eerst van wat te koop is, anders van alles. null als de combinatie niet
 * bestaat.
 */
export function laagste(varianten: Variant[], keuze: Keuze): number | null {
  const passend = varianten.filter((v) => past(v, keuze));
  const teKoop = passend.filter((v) => !weg(v));
  const prijzen = (teKoop.length ? teKoop : passend).map((v) => v.cents);
  return prijzen.length ? Math.min(...prijzen) : null;
}

/** Is deze optie bij de rest van de keuze uitverkocht? Een combinatie die niet bestaat is ook niet te koop. */
export function optieUit(varianten: Variant[], keuze: Keuze, groep: string, waarde: string): boolean {
  return !varianten.some((v) => past(v, { ...keuze, [groep]: waarde }) && !weg(v));
}

/** Waarmee de pagina opent: overal de eerste optie die te koop is, behalve waar de klant eerst zelf moet kiezen. */
export function begin(groepen: KeuzeGroep[], varianten: Variant[], voorkeur: Keuze = {}): Keuze {
  const keuze: Keuze = {};
  for (const g of groepen) {
    if (voorkeur[g.naam] && g.opties.some((o) => o.naam === voorkeur[g.naam])) keuze[g.naam] = voorkeur[g.naam];
    else if (g.soort === "lijst" && g.eerstKiezen) continue;
    else keuze[g.naam] = (g.opties.find((o) => !optieUit(varianten, keuze, g.naam, o.naam)) ?? g.opties[0]).naam;
  }
  return keuze;
}

/** Wat je bespaart door er meer tegelijk te nemen: het verschil met losse stuks. null als het niets scheelt. */
export function besparing(eenCents: number, stuks: number, samenCents: number): { cents: number; procent: number } | null {
  const los = eenCents * stuks;
  const cents = los - samenCents;
  return stuks > 1 && cents > 0 ? { cents, procent: Math.round((cents / los) * 100) } : null;
}

/** Een punt per hele dollar. */
export const punten = (cents: number): number => Math.floor(cents / 100);

/**
 * Waar het seintje over gaat. Is alles uitverkocht, dan het hele product; anders de keuze die ervoor zorgt: eerst de kleur
 * (die is in geen enkele maat meer te koop), anders de maat.
 */
export function seintjeOver(varianten: Variant[], keuze: Keuze, product = "dit product"): string {
  if (varianten.every(weg)) return product;
  if (keuze.Kleur && varianten.filter((v) => v.keuzes.Kleur === keuze.Kleur).every(weg)) return "deze kleur";
  return keuze.Maat ? "deze maat" : product;
}

/** De regel voor de winkelmand. Een keuze die al in de naam staat ("Sierkussen Groen") komt niet nog een keer. De server bouwt de mand bij het afrekenen opnieuw op; deze prijs is voor de weergave. */
export function mandregel(v: Variant, groepen: KeuzeGroep[], naam: string, foto: string | null): CartLine {
  const name = v.naam ?? naam;
  return { productId: v.productId, variationId: v.variationId, qty: 1, name, variant: groepen.map((g) => v.keuzes[g.naam]).filter((w) => w && !name.endsWith(w)).join(", "), image: v.foto ?? foto, priceCents: v.cents, href: v.href };
}
