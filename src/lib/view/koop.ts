// De rekenregels van het koopdeel: welke variant hoort bij een keuze, welke prijs hoort erbij en wat is uitverkocht.
// Zuiver en zonder scherm, getest in tests/koop.test.ts. Bedragen zijn hele dollarcenten.
// De gegevens komen van de server (koopproduct.ts); hier wordt niets opgehaald of bedacht.
import type { CartLine } from "@/lib/cart";
import type { SizeRow } from "@/lib/size-match";
import type { Beeld, CardProduct, Kleur } from "./types";

export interface Variant {
  /** null: ontwerpgegevens, bestaat niet in WooCommerce. */
  productId: number | null;
  /** 0 bij een product zonder varianten. */
  variationId: number;
  /** Per keuzegroep de waarde: { Kleur: "Wit", Maat: "160/180 × 200 cm" }. Leeg bij een product zonder keuze. */
  keuzes: Record<string, string>;
  cents: number;
  voorraad: CardProduct["voorraad"];
  /** Foto van deze kleur, voor de vaste bestelbalk. */
  foto?: string;
  /** Adres waarop precies deze keuze klaarstaat. */
  href: string;
  /** De regel voor de winkelmand, kant en klaar uit de catalogus (regelVan), ook als hij nu op is. null: bestaat niet in WooCommerce. */
  regel: CartLine | null;
  /** Eigen naam als elke kleur zo heet: "Sierkussen Groen". Anders geldt de naam van het product. */
  naam?: string;
}

interface Groep {
  /** Sleutel in Variant.keuzes, en het label boven de keuze: "Kleur", "Maat", "Aantal". */
  naam: string;
  /** Per optie het woord in het adres: { "160/180 × 200 cm": "160-180x200" }. Zonder dit staat de keuze niet in het adres. */
  adres?: Record<string, string>;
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
  kolommen?: 2 | 3;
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
  opties: { naam: string; /** Zoals de klant het leest, als de winkel het anders noemt: "1 kussen". */ toon?: string; beeld: Beeld | null; /** Hoeveel kussens: 2 of meer geeft het rondje "2×" op de foto. */ aantal: number; /** Het label op de tegel, een vaste keuze per product. */ populair?: boolean; /** In dollarcenten. Alleen als de winkel korting geeft. */ korting?: number }[];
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

const STANDEN: Variant["voorraad"][] = ["op-voorraad", "bijna-uitverkocht", "nalevering", "uitverkocht"];
/**
 * De voorraadregel bij deze keuze. Is er nog een maat te kiezen, dan het beste wat er is: een schaarse maat zegt niets over de rest
 * (zelfde regel als op de kaart, voorraadVanProduct).
 */
export const voorraadBij = (varianten: Variant[], keuze: Keuze): Variant["voorraad"] => STANDEN.find((stand) => varianten.some((v) => past(v, keuze) && v.voorraad === stand)) ?? "uitverkocht";

/** Is deze optie bij de rest van de keuze uitverkocht? Een combinatie die niet bestaat is ook niet te koop. */
export function optieUit(varianten: Variant[], keuze: Keuze, groep: string, waarde: string): boolean {
  return !varianten.some((v) => past(v, { ...keuze, [groep]: waarde }) && !weg(v));
}

/** Bestaat deze optie bij de rest van de keuze? Niet elke maat is er in elke kleur. */
export const bestaat = (varianten: Variant[], keuze: Keuze, groep: string, waarde: string): boolean => varianten.some((v) => past(v, { ...keuze, [groep]: waarde }));

/**
 * Waarmee de pagina opent: overal de eerste optie die te koop is, behalve waar de klant eerst zelf moet kiezen. Een
 * voorkeur (uit het adres) gaat voor, ook als die uitverkocht is, zolang hij bestaat.
 */
export function begin(groepen: KeuzeGroep[], varianten: Variant[], voorkeur: Keuze = {}): Keuze {
  const keuze: Keuze = {};
  for (const g of groepen) {
    const opties = g.opties.map((o) => o.naam).filter((naam) => bestaat(varianten, keuze, g.naam, naam));
    if (opties.includes(voorkeur[g.naam])) keuze[g.naam] = voorkeur[g.naam];
    else if (g.soort === "lijst" && g.eerstKiezen && opties.length > 1) continue;
    else keuze[g.naam] = opties.find((naam) => !optieUit(varianten, keuze, g.naam, naam)) ?? opties[0] ?? g.opties[0].naam;
  }
  return keuze;
}

/** Kiest een optie. Wat daarna niet meer samen bestaat (deze maat is er niet in die kleur) begint opnieuw. */
export function kies(groepen: KeuzeGroep[], varianten: Variant[], keuze: Keuze, groep: string, waarde: string): Keuze {
  const nieuw = { ...keuze, [groep]: waarde };
  if (varianten.some((v) => past(v, nieuw))) return nieuw;
  // De aangetikte optie blijft altijd staan; die gaat dus voorop.
  const eerst = [...groepen].sort((a, b) => Number(b.naam === groep) - Number(a.naam === groep));
  return begin(eerst, varianten, nieuw);
}

const pad = (href: string) => href.split("?")[0];
const woord = (g: KeuzeGroep) => g.naam.toLowerCase();

/** Leest de keuze uit het adres. Staat elke kleur op een eigen pagina, dan zegt het pad welke kleur het is. */
export function leesAdres(groepen: KeuzeGroep[], varianten: Variant[], adres: { pathname: string; search: string }): Keuze {
  const vraag = new URLSearchParams(adres.search);
  const opPagina = varianten.filter((v) => pad(v.href) === adres.pathname);
  return Object.fromEntries(
    groepen.flatMap((g) => {
      const hier = new Set(opPagina.map((v) => v.keuzes[g.naam]));
      const gevraagd = vraag.get(woord(g));
      const naam = (gevraagd && Object.entries(g.adres ?? {}).find(([, w]) => w === gevraagd)?.[0]) || (hier.size === 1 && !g.adres ? [...hier][0] : undefined);
      return naam ? [[g.naam, naam]] : [];
    }),
  );
}

/** Het adres bij een keuze, om te delen of te bewaren. Andere delen van het adres (utm) blijven staan. */
export function maakAdres(groepen: KeuzeGroep[], varianten: Variant[], keuze: Keuze, huidig: { pathname: string; search: string }): string {
  const vraag = new URLSearchParams(huidig.search);
  for (const g of groepen) {
    const w = g.adres?.[keuze[g.naam]];
    if (w) vraag.set(woord(g), w);
    else vraag.delete(woord(g));
  }
  const v = varianten.find((x) => past(x, keuze));
  const tekst = vraag.toString();
  return (v ? pad(v.href) : huidig.pathname) + (tekst && `?${tekst}`);
}

/**
 * Waar het seintje over gaat. Is alles uitverkocht, dan het hele product; anders de keuze die ervoor zorgt: eerst de kleur
 * (die is in geen enkele maat meer te koop), anders de maat.
 */
export function seintjeOver(varianten: Variant[], keuze: Keuze, product = "dit product"): string {
  if (varianten.every(weg)) return product;
  if (kleurWeg(varianten, keuze)) return "deze kleur";
  return keuze.Maat ? "deze maat" : product;
}
const kleurWeg = (varianten: Variant[], keuze: Keuze) => !!keuze.Kleur && varianten.filter((v) => v.keuzes.Kleur === keuze.Kleur).every(weg);

/**
 * Waarvoor we iemand aanmelden. Is het hele WooCommerce product op (vaak: deze kleur), dan voor elke maat ervan
 * (variationId 0); anders voor precies de gekozen variant.
 */
export function seintjeVoor(varianten: Variant[], keuze: Keuze): { productId: number; variationId: number } | null {
  const v = gekozen(varianten, keuze) ?? varianten.find((x) => past(x, keuze));
  if (!v?.productId) return null;
  const allesOp = varianten.filter((x) => x.productId === v.productId).every(weg);
  return { productId: v.productId, variationId: allesOp ? 0 : v.variationId };
}
