// De eigen catalogus van de site: wat de winkel toont, los van hoe WooCommerce het opslaat. Pure functies, geen netwerk.
// WooCommerce levert id's, USD prijzen, voorraad en foto's (Product); config/structure.ts bepaalt naam, bundeling en volgorde.
// Uitleg voor wie hem gebruikt: docs/catalogus.md.
import "server-only";
import { EIGEN_BEELDEN, FOTOS_PER_KLEUR, KLEUR_HEX, type EigenBeeld } from "@/config/beelden";
import { KLEURGROEP } from "@/config/categorieen";
import { sleutel as sleutelVan, WINKEL_FAMILIES, type CategorieSlug, type Deel, type Kleurkeuze, type Maatsoort, type WinkelFamilie } from "@/config/structure";
import fotoMaten from "@/data/foto-maten.json";
import type { CartLine } from "../cart";
import { usdCentsToSrd, type Rates } from "../money";
import { attributeOrder, optionLabel } from "./format";
import { bestandsnaam, uploadPad } from "./fotos";
import type { CardProduct, Maatkeuze } from "../view/types";
import type { Product, StockStatus } from "./types";

export type Voorraad = "op-voorraad" | "bijna-uitverkocht" | "uitverkocht" | "nalevering";

export interface Foto extends EigenBeeld {
  /** Leeg als de naam er al naast staat: dan is het beeld versiering. */
  alt: string;
}

export interface WinkelVariant {
  /** null: bestaat niet in WooCommerce (ontwerpgegevens), dus nooit te bestellen. */
  productId: number | null;
  /** 0 bij een product zonder varianten, net als in de winkelmand. null: bestaat niet in WooCommerce. */
  variationId: number | null;
  /** Kleurnaam, leeg als het product geen kleuren heeft. */
  kleur: string;
  /** Overige keuzes zoals de klant ze leest: { Maat: "160/180 × 200 cm" }, { Aantal: "2 kussens" }. */
  keuzes: Record<string, string>;
  /** Toevoeging bij de keuze: "Queen, met 2 kussenslopen". */
  noot: string;
  prijsUsdCents: number;
  /** De normale prijs. Hoger dan prijsUsdCents bij een aanbieding in de winkel. */
  normalePrijsUsdCents: number;
  voorraad: Voorraad;
  /** Hoeveel er nog zijn, alleen als de winkel dat openbaar zegt (bij weinig voorraad). Anders null. */
  over: number | null;
}

export interface WinkelKleur {
  naam: string;
  /** Voor in het adres: "pastel-blauw". */
  sleutel: string;
  /** Leeg bij een kleur die alleen een fototegel heeft. */
  hex: string;
  /** Licht bolletje: dat krijgt een randje, anders valt het weg op wit. */
  licht: boolean;
  /** Gewone kleur voor het filter: "Blauw" voor Pastel Blauw. */
  groep: string;
  productId: number | null;
  /** Slug van dit WooCommerce product op de huidige sleepstore.sr. */
  slug: string;
  /** Pagina waarop deze kleur gekozen is. */
  href: string;
  /** Foto op de kaart en de fototegel: eigen foto als die er is, anders de eerste uit de winkel. */
  beeld: Foto | null;
  /** Galerij: alle foto's uit WooCommerce in de volgorde van de winkel. */
  fotos: Foto[];
  uitverkocht: boolean;
}

export interface WinkelOptie {
  naam: string;
  waarden: string[];
}

export interface WinkelProduct {
  /** Vaste naam in de code: de slug van de familie in config/structure.ts. */
  sleutel: string;
  /** Het vaste adres van de pagina. Bij kleurpagina "eigen" heeft elke kleur een eigen adres, zie kleuren[].href. */
  slug: string;
  /** Volledige naam zonder kleur: "Jersey hoeslaken". */
  naam: string;
  /** Korte regel onder de naam. */
  regel: string;
  categorie: CategorieSlug;
  /** Soort binnen de categorie: "jersey". */
  soort: string | null;
  /** Korte naam in de filter op Hoeslakens. */
  filter: string | null;
  status: "te-koop" | "notConfigured";
  kleurkeuze: Kleurkeuze | null;
  kleurpagina: "eigen" | "samen";
  /** Leeg als er niets aan kleur te kiezen of te noemen valt. In de volgorde van de winkel. */
  kleuren: WinkelKleur[];
  /** Foto's van een product zonder kleuren; bij kleuren die van de eerste kleur op voorraad. */
  beeld: Foto | null;
  fotos: Foto[];
  opties: WinkelOptie[];
  varianten: WinkelVariant[];
  /** false bij hoeslakens: de klant kiest zelf een maat, tot die tijd staat er de laagste prijs. */
  keuzeVooraf: boolean;
  delen: Deel[];
  maatsoort: Maatsoort | null;
  specificaties: [string, string][];
  labels: string[];
}

const VOORRAAD: Record<StockStatus, Voorraad> = { instock: "op-voorraad", outofstock: "uitverkocht", onbackorder: "nalevering" };
const voorraadVan = (s: StockStatus, over: number | undefined): Voorraad => (s === "instock" && over ? "bijna-uitverkocht" : VOORRAAD[s]);

/** Lichter dan ongeveer 78% op de schaal die het oog volgt. */
function isLicht(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return hex !== "" && (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.75;
}

const MATEN = fotoMaten as unknown as Record<string, [number, number]>;
/** Een foto die na de laatste meting is toegevoegd. Vierkant is in deze winkel de gewone verhouding. */
const ONBEKEND: [number, number] = [1200, 1200];
function winkelfoto(src: string, alt: string): Foto {
  const pad = uploadPad(src);
  const [breedte, hoogte] = (pad && MATEN[pad]) || ONBEKEND;
  return { src, breedte, hoogte, alt };
}
const kaartfoto = (slug: string, fotos: Foto[]): Foto | null => {
  const eigen = EIGEN_BEELDEN[slug]?.kaart;
  return eigen ? { ...eigen, alt: "" } : fotos[0] ? { ...fotos[0], alt: "" } : null;
};

const aantalUit = (tekst: string) => Number(/^\d+/.exec(tekst)?.[0] ?? 0);

/** De varianten van één WooCommerce product. Kleur als keuze binnen het product komt in `kleur`, de rest in `keuzes`. */
function variantenVan(p: Product, kleur: string, aantallen: number[] | undefined): WinkelVariant[] {
  if (p.variations.length === 0) {
    // Variabel zonder geladen varianten: niet te bestellen, dus niet tonen.
    if (p.type === "variable") return [];
    return [{ productId: p.id, variationId: 0, kleur, keuzes: {}, noot: "", prijsUsdCents: p.priceCents, normalePrijsUsdCents: p.regularPriceCents ?? p.priceCents, voorraad: voorraadVan(p.stockStatus, p.stockLeft), over: p.stockLeft ?? null }];
  }
  return p.variations.flatMap((v) => {
    const namen = attributeOrder(Object.keys(v.attributes)).filter((n) => kleur !== "" || n !== "Kleur");
    const labels = namen.map((n) => [n, optionLabel(v.attributes[n])] as const);
    const keuzes = Object.fromEntries(labels.map(([n, l]) => [n, l.main]));
    if (aantallen && keuzes.Aantal && !aantallen.includes(aantalUit(keuzes.Aantal))) return [];
    return [
      {
        productId: p.id,
        variationId: v.id,
        kleur: kleur || (v.attributes.Kleur ?? ""),
        keuzes,
        noot: labels.map(([, l]) => l.note).filter(Boolean).join(", "),
        prijsUsdCents: v.priceCents,
        normalePrijsUsdCents: v.regularPriceCents,
        voorraad: voorraadVan(v.stockStatus, v.stockLeft),
        over: v.stockLeft ?? null,
      },
    ];
  });
}

/** Te bestellen: bestaat in WooCommerce en is niet uitverkocht. Nalevering mag ook besteld worden. */
export const teBestellen = (v: WinkelVariant) => v.productId !== null && v.voorraad !== "uitverkocht";
const opVoorraad = (v: WinkelVariant) => v.voorraad === "op-voorraad" || v.voorraad === "bijna-uitverkocht";

/** Maten kleinste eerst (breedte, dan lengte); andere keuzes op prijs. Woo geeft per kleur een eigen volgorde. */
const maatgetal = (m: string) => Number(/^\d+/.exec(m)?.[0] ?? 0) * 1000 + Number(/×\s*(\d+)/.exec(m)?.[1] ?? 0);
function optiesVan(varianten: WinkelVariant[]): WinkelOptie[] {
  return attributeOrder([...new Set(varianten.flatMap((v) => Object.keys(v.keuzes)))]).flatMap((naam) => {
    const waarden = [...new Set(varianten.map((v) => v.keuzes[naam]).filter(Boolean))];
    if (naam === "Maat") waarden.sort((a, b) => maatgetal(a) - maatgetal(b));
    return waarden.length ? [{ naam, waarden }] : [];
  });
}

function bouw(f: WinkelFamilie, perId: Map<number, Product>, ontwerp: boolean): WinkelProduct | null {
  const inWinkel = f.members.flatMap((lid) => {
    const product = lid.productId === null ? undefined : perId.get(lid.productId);
    return product ? [{ lid, product }] : [];
  });
  // Ontwerpgegevens alleen zolang er nog niets van in de winkel staat, en alleen in de demo.
  const schets = inWinkel.length === 0 && ontwerp && !!f.ontwerp && f.members.every((l) => l.productId === null);
  const leden = schets ? f.members.map((lid) => ({ lid, product: null })) : inWinkel;
  if (leden.length === 0) return null;

  const kleurpagina = f.kleurpagina ?? "samen";
  const slug = f.members[0].slug;
  const varianten: WinkelVariant[] = [];
  const kleuren: WinkelKleur[] = [];
  const losseFotos: Foto[] = [];

  for (const { lid, product } of leden) {
    const eigen = product
      ? variantenVan(product, lid.color, f.aantallen)
      : f.ontwerp!.waarden.map((w): WinkelVariant => ({ productId: null, variationId: null, kleur: lid.color, keuzes: { [f.ontwerp!.optie]: w.naam }, noot: "", prijsUsdCents: w.prijsUsdCents, normalePrijsUsdCents: w.prijsUsdCents, voorraad: "op-voorraad", over: null }));
    if (eigen.length === 0) continue;
    varianten.push(...eigen);
    const namen = [...new Set(eigen.map((v) => v.kleur).filter(Boolean))];
    if (namen.length === 0) losseFotos.push(...(product?.images ?? []).map((i, n) => winkelfoto(i.src, n ? `${f.title}, foto ${n + 1}` : f.title)));
    for (const naam of namen) {
      const perKleur = FOTOS_PER_KLEUR[lid.slug];
      const hoort = (src: string, kleur: string) => !!perKleur?.[kleur]?.some((begin) => bestandsnaam(src).startsWith(begin));
      const images = (product?.images ?? []).filter((i) => !perKleur?.[naam] || hoort(i.src, naam) || !Object.keys(perKleur).some((k) => hoort(i.src, k)));
      const volledig = `${f.title} ${naam}`;
      const fotos = images.map((i, n) => winkelfoto(i.src, n ? `${volledig}, foto ${n + 1}` : volledig));
      const beeld = kaartfoto(lid.slug, fotos);
      const hex = lid.hex || KLEUR_HEX[naam] || "";
      const sleutel = sleutelVan(naam);
      kleuren.push({
        naam,
        sleutel,
        hex,
        licht: isLicht(hex),
        groep: KLEURGROEP[naam] ?? naam,
        productId: product?.id ?? null,
        slug: lid.slug,
        href: kleurpagina === "eigen" ? `/product/${lid.slug}` : `/product/${slug}?kleur=${sleutel}`,
        beeld,
        fotos: fotos.length ? fotos : beeld ? [{ ...beeld, alt: volledig }] : [],
        uitverkocht: eigen.filter((v) => v.kleur === naam).every((v) => v.voorraad === "uitverkocht"),
      });
    }
  }
  if (varianten.length === 0) return null;
  const voorop = kleuren.find((k) => !k.uitverkocht) ?? kleuren[0];
  const product = leden.find(({ lid }) => lid.slug === voorop?.slug)?.product ?? leden[0].product;
  return {
    sleutel: f.slug,
    slug,
    naam: f.title,
    regel: f.tagline,
    categorie: f.category,
    soort: f.type ?? null,
    filter: f.filter ?? null,
    status: schets ? "notConfigured" : "te-koop",
    kleurkeuze: kleuren.length ? (f.kleurkeuze ?? "bolletjes") : null,
    kleurpagina,
    kleuren,
    beeld: voorop ? voorop.beeld : kaartfoto(slug, losseFotos),
    fotos: voorop ? voorop.fotos : losseFotos,
    opties: optiesVan(varianten),
    varianten,
    keuzeVooraf: f.category !== "hoeslakens",
    delen: f.delen ?? [],
    maatsoort: f.maatsoort ?? null,
    // De kleur hoort bij één WooCommerce product, niet bij de hele bundel.
    specificaties: (product?.specs ?? []).filter(([naam]) => naam !== "Kleur" || kleuren.length === 0),
    labels: [...new Set(leden.flatMap((l) => l.product?.wooCategories ?? []))],
  };
}

/**
 * Alle producten die de winkel toont, in de volgorde van Paper. `ontwerp`: ook producten die nog niet in WooCommerce staan
 * (status "notConfigured"), uitsluitend voor de demo en een preview. In productie vallen die weg.
 */
export function bouwWinkel(producten: Product[], { ontwerp = false }: { ontwerp?: boolean } = {}): WinkelProduct[] {
  const perId = new Map(producten.map((p) => [p.id, p]));
  return WINKEL_FAMILIES.map((f) => bouw(f, perId, ontwerp)).filter((p): p is WinkelProduct => p !== null);
}

// ---- Lezen ----

export const variantenVanKleur = (p: WinkelProduct, kleur?: string) => (kleur ? p.varianten.filter((v) => v.kleur === kleur) : p.varianten);

/**
 * De laagste prijs die je nu echt kunt bestellen: een uitverkochte maat telt niet mee. Is alles uitverkocht, dan de laagste
 * prijs van de winkel. Bij kussens is dat altijd één stuk.
 */
export function laagstePrijs(p: WinkelProduct, kleur?: string): number {
  const lijst = variantenVanKleur(p, kleur);
  const over = lijst.filter(teBestellen);
  return Math.min(...(over.length ? over : lijst).map((v) => v.prijsUsdCents));
}

export function voorraadVanProduct(p: WinkelProduct, kleur?: string): Voorraad {
  const over = variantenVanKleur(p, kleur).filter((v) => v.voorraad !== "uitverkocht");
  if (over.length === 0) return "uitverkocht";
  const nu = over.filter(opVoorraad);
  if (nu.length === 0) return "nalevering";
  // Pas "bijna uitverkocht" als dat voor alles geldt wat er nog is; één schaarse maat zegt niets over het product.
  return nu.length === over.length && nu.every((v) => v.voorraad === "bijna-uitverkocht") ? "bijna-uitverkocht" : "op-voorraad";
}

/** Volledige naam met kleur: "Bamboekatoen lakenset Desert Brown". */
export const naamMetKleur = (p: WinkelProduct, kleur?: string) => (kleur ? `${p.naam} ${kleur}` : p.naam);

/** Wat er gekozen is, op één regel: "Paars, 160/180 × 200 cm". */
export const keuzeTekst = (v: WinkelVariant) => [v.kleur, ...attributeOrder(Object.keys(v.keuzes)).map((n) => v.keuzes[n])].filter(Boolean).join(", ");

/** Adres waarop precies deze keuze klaarstaat (kleur en maat), ook voor Google. */
export function variantHref(p: WinkelProduct, v: WinkelVariant): string {
  const [pad, vraag] = (p.kleuren.find((k) => k.naam === v.kleur)?.href ?? `/product/${p.slug}`).split("?");
  const q = new URLSearchParams(vraag);
  for (const [naam, waarde] of Object.entries(v.keuzes)) if ((p.opties.find((o) => o.naam === naam)?.waarden.length ?? 0) > 1) q.set(sleutelVan(naam), sleutelVan(waarde));
  const s = q.toString();
  return s ? `${pad}?${s}` : pad;
}

/** Leest de keuze terug uit het adres (?kleur=paars&maat=160-180x200). null: geen volledige, bestaande keuze. */
export function variantUitAdres(p: WinkelProduct, vraag: Record<string, string | undefined>, kleur?: string): WinkelVariant | null {
  const gevraagd = kleur ?? p.kleuren.find((k) => k.sleutel === vraag.kleur)?.naam;
  const lijst = variantenVanKleur(p, gevraagd ?? vooraankleur(p)?.naam);
  const namen = p.opties.map((o) => sleutelVan(o.naam)).filter((n) => vraag[n]);
  if (namen.length === 0) return null;
  const passend = lijst.filter((v) => Object.entries(v.keuzes).every(([n, w]) => !vraag[sleutelVan(n)] || vraag[sleutelVan(n)] === sleutelVan(w)));
  return passend.length === 1 ? passend[0] : null;
}

/** De kleur die vooraf gekozen is: de eerste die op voorraad is. */
export const vooraankleur = (p: WinkelProduct): WinkelKleur | null => p.kleuren.find((k) => !k.uitverkocht) ?? p.kleuren[0] ?? null;

/** De variant die bij het openen gekozen is. null: eerst zelf kiezen (hoeslakens met meer dan één maat). */
export function standaardVariant(p: WinkelProduct, kleur?: string): WinkelVariant | null {
  const lijst = variantenVanKleur(p, kleur);
  if (!p.keuzeVooraf && lijst.length > 1) return null;
  return lijst.find(teBestellen) ?? lijst[0] ?? null;
}

/**
 * De regel voor de winkelmand als het product direct van de kaart in de mand kan: op voorraad en niets meer te kiezen
 * behalve het aantal. null: het mandje op de kaart gaat naar de productpagina. Nalevering ook niet, dat hoort de klant eerst
 * te lezen.
 */
export function mandregel(p: WinkelProduct, kleur?: string): CartLine | null {
  if (p.status !== "te-koop" || (!kleur && p.kleuren.length > 1)) return null;
  const lijst = variantenVanKleur(p, kleur);
  const alleenAantal = lijst.every((v) => Object.keys(v.keuzes).every((n) => n === "Aantal"));
  if (lijst.length > 1 && !alleenAantal) return null;
  const v = [...lijst].sort((a, b) => a.prijsUsdCents - b.prijsUsdCents)[0];
  return v && opVoorraad(v) ? naarMandregel(p, v) : null;
}

/** De regel voor de winkelmand, ook van een variant die nu uitverkocht is. null: bestaat niet in WooCommerce. */
export function regelVan(p: WinkelProduct, v: WinkelVariant, qty = 1): CartLine | null {
  if (v.productId === null || v.variationId === null) return null;
  const kleur = p.kleuren.find((k) => k.naam === v.kleur);
  return { productId: v.productId, variationId: v.variationId, qty, name: p.naam, variant: keuzeTekst(v), image: (kleur?.beeld ?? p.beeld)?.src ?? null, priceCents: v.prijsUsdCents, href: variantHref(p, v) };
}

/** Zet een gekozen variant om in een regel voor de winkelmand. null als hij niet te bestellen is. */
export const naarMandregel = (p: WinkelProduct, v: WinkelVariant, qty = 1): CartLine | null => (teBestellen(v) ? regelVan(p, v, qty) : null);

/** "180 × 200, King": de maat zoals het paneel "Kies je maat" hem noemt, zonder cm en zonder wat erbij zit. */
const maatnaam = (v: WinkelVariant) => [v.keuzes.Maat.replace(/ cm$/, ""), ...v.noot.split(", ").filter((n) => n && !/^met /i.test(n))].join(", ");

/**
 * De maten voor "Kies je maat", als de maat het enige is wat nog te kiezen valt. Uitverkochte maten staan erbij, als niet te
 * kiezen. undefined: er valt meer (of niets) te kiezen, of er is een maat op nalevering; dat hoort de klant eerst te lezen.
 */
export function maatkeuzes(p: WinkelProduct, kleur?: string): Maatkeuze[] | undefined {
  const lijst = variantenVanKleur(p, kleur);
  if (lijst.length < 2 || new Set(lijst.map((v) => v.kleur)).size > 1) return undefined;
  if (!lijst.some(opVoorraad) || lijst.some((v) => v.voorraad === "nalevering" || Object.keys(v.keuzes).join() !== "Maat")) return undefined;
  return [...lijst]
    .sort((a, b) => maatgetal(a.keuzes.Maat) - maatgetal(b.keuzes.Maat))
    .flatMap((v) => {
      const regel = regelVan(p, v, 1);
      return regel ? [{ naam: maatnaam(v), regel, uitverkocht: v.voorraad === "uitverkocht" }] : [];
    });
}

// ---- Kaarten ----

/** Een kaart voor de schermen (CardProduct), met extra velden om te filteren en te sorteren. */
export interface WinkelKaart extends CardProduct {
  regel: string;
  prijsUsdCents: number;
  prijsSrd: number;
  kleuren: { naam: string; hex: string; licht: boolean; uitverkocht: boolean }[];
  status: WinkelProduct["status"];
  /** De familie waar de kaart bij hoort. */
  sleutel: string;
  categorie: CategorieSlug;
  filter: string | null;
  /** Gewone kleuren en maten die nu te bestellen zijn, voor het filter op Hoeslakens. */
  kleurgroepen: string[];
  filtermaten: string[];
}

export function kaart(p: WinkelProduct, kleur?: string, koers?: Rates): WinkelKaart {
  const gekozen = kleur ? p.kleuren.find((k) => k.naam === kleur) : undefined;
  const cents = laagstePrijs(p, kleur);
  const over = variantenVanKleur(p, kleur).filter((v) => v.voorraad !== "uitverkocht");
  return {
    slug: gekozen?.slug ?? p.slug,
    naam: naamMetKleur(p, kleur),
    regel: p.regel,
    href: gekozen?.href ?? `/product/${p.slug}`,
    prijsUsdCents: cents,
    prijsSrd: usdCentsToSrd(cents, koers),
    beeld: gekozen ? gekozen.beeld : p.beeld,
    voorraad: voorraadVanProduct(p, kleur),
    // Eén kleur is geen keuze, en een kleur zonder tint (sierkussen) heeft geen bolletje.
    kleuren: kleur || p.kleuren.length < 2 ? [] : p.kleuren.filter((k) => k.hex).map(({ naam, hex, licht, uitverkocht }) => ({ naam, hex, licht, uitverkocht })),
    mandregel: mandregel(p, kleur),
    maten: maatkeuzes(p, kleur),
    status: p.status,
    sleutel: p.sleutel,
    categorie: p.categorie,
    filter: p.filter,
    kleurgroepen: [...new Set(over.map((v) => p.kleuren.find((k) => k.naam === v.kleur)?.groep).filter((g): g is string => !!g))],
    filtermaten: [...new Set(over.map((v) => v.keuzes.Maat).filter(Boolean))].sort((a, b) => maatgetal(a) - maatgetal(b)),
  };
}

/** De kaarten van een product: één per kleur als elke kleur een eigen pagina heeft, anders één voor alles. */
export const kaartenVan = (p: WinkelProduct, koers?: Rates): WinkelKaart[] => (p.kleurpagina === "eigen" && p.kleuren.length ? p.kleuren.map((k) => kaart(p, k.naam, koers)) : [kaart(p, undefined, koers)]);

/** Alle kaarten van een categorie in de volgorde van Paper; uitverkocht staat achteraan. */
export function kaartenIn(winkel: WinkelProduct[], categorie: CategorieSlug, koers?: Rates): WinkelKaart[] {
  const alle = winkel.filter((p) => p.categorie === categorie).flatMap((p) => kaartenVan(p, koers));
  return [...alle.filter((k) => k.voorraad !== "uitverkocht"), ...alle.filter((k) => k.voorraad === "uitverkocht")];
}

/** Eén kaart op productslug, voor sliders met een vaste keuze ("Andere klanten bekijken ook", homepage). */
export function kaartVanSlug(winkel: WinkelProduct[], slug: string, koers?: Rates): WinkelKaart | null {
  const p = zoekProduct(winkel, slug);
  return p ? (p.product.kleurpagina === "eigen" && p.kleur ? kaart(p.product, p.kleur.naam, koers) : kaart(p.product, undefined, koers)) : null;
}

// ---- Productpagina ----

function zoekProduct(winkel: WinkelProduct[], slug: string): { product: WinkelProduct; kleur: WinkelKleur | null } | null {
  for (const product of winkel) {
    const kleur = product.kleuren.find((k) => k.slug === slug) ?? null;
    if (kleur || product.slug === slug) return { product, kleur };
  }
  return null;
}

export type Productpagina =
  | { soort: "pagina"; product: WinkelProduct; kleur: WinkelKleur | null; /** De kop boven de prijs. */ titel: string; canoniek: string }
  /** Deze slug hoort bij een gebundeld product: stuur door, de gekozen kleur blijft bewaard. */
  | { soort: "doorverwijzing"; naar: string };

/** null: deze slug bestaat niet (of staat niet meer in de winkel). */
export function productpagina(winkel: WinkelProduct[], slug: string, kleurSleutel?: string): Productpagina | null {
  const raak = zoekProduct(winkel, slug);
  if (!raak) return null;
  const { product } = raak;
  if (product.kleurpagina === "eigen") {
    const kleur = raak.kleur ?? vooraankleur(product);
    // De lakenset heet op elke kleurpagina hetzelfde (Paper); bij de andere hoort de kleur in de naam.
    const titel = product.categorie === "lakensets" ? product.naam : naamMetKleur(product, kleur?.naam);
    return { soort: "pagina", product, kleur, titel, canoniek: `/product/${slug}` };
  }
  if (slug !== product.slug) return { soort: "doorverwijzing", naar: raak.kleur?.href ?? `/product/${product.slug}` };
  const kleur = product.kleuren.find((k) => k.sleutel === kleurSleutel) ?? vooraankleur(product);
  return { soort: "pagina", product, kleur, titel: product.naam, canoniek: `/product/${product.slug}` };
}

/** Slugs met een eigen pagina, voor generateStaticParams en de sitemap. Ontwerpgegevens horen niet in de sitemap. */
export const paginaSlugs = (winkel: WinkelProduct[], { ontwerp = false }: { ontwerp?: boolean } = {}): string[] =>
  winkel.filter((p) => ontwerp || p.status === "te-koop").flatMap((p) => (p.kleurpagina === "eigen" && p.kleuren.length ? p.kleuren.map((k) => k.slug) : [p.slug]));

// ---- Kussens per aantal ----

export interface Staffel {
  aantal: number;
  variant: WinkelVariant;
  /** 0 als de winkel geen korting geeft. */
  bespaarUsdCents: number;
  /** Hele procenten. */
  procent: number;
}

/**
 * De aantalvakjes bij kussens. De korting zit in WooCommerce, in de prijs van de bundel: hier rekenen we alleen uit wat het
 * scheelt met losse kussens. Leeg als er geen aantal te kiezen is (Hotel Verenkussen).
 */
export function staffel(p: WinkelProduct): Staffel[] {
  const rijen = p.varianten.flatMap((v) => (v.keuzes.Aantal ? [{ aantal: aantalUit(v.keuzes.Aantal), variant: v }] : [])).sort((a, b) => a.aantal - b.aantal);
  const los = rijen.find((r) => r.aantal === 1)?.variant.prijsUsdCents;
  if (!los || rijen.length < 2) return [];
  return rijen.map((r) => {
    const bespaarUsdCents = Math.max(0, los * r.aantal - r.variant.prijsUsdCents);
    return { ...r, bespaarUsdCents, procent: Math.round((bespaarUsdCents * 100) / (los * r.aantal)) };
  });
}
