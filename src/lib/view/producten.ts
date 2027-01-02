// Van de catalogus naar een kaart. Leest alleen; prijs en voorraad komen altijd uit de winkel, nooit uit dit bestand.
// Namen, korte regels en beelden komen uit het ontwerp (Paper, homepage en megamenu).
import "server-only";
import { familyViews, type FamilyView, type Product } from "@/lib/catalog";
import { sortVariations, variantText } from "@/lib/catalog/format";
import { usdCentsToSrd } from "@/lib/money";
import { TEGELS, sierkussenTegel } from "./beelden";
import { LINKS } from "./links";
import type { Beeld, CardProduct } from "./types";
import { TOON_SIERKUSSENS } from "./zichtbaar";

interface Opmaak {
  /** Product ID in WooCommerce. */
  id: number;
  naam: string;
  regel?: string;
  beeld: Beeld;
}

const HOOFDKUSSENS: Opmaak[] = [
  { id: 23161, naam: "OrthiFlex Pillow", regel: "Drie lagen die je zelf aanpast", beeld: TEGELS.orthiflex },
  { id: 19021, naam: "Memory Foam Pillow", regel: "Past zich aan je houding aan", beeld: TEGELS.memoryFoam },
  { id: 23162, naam: "3D Sense Pillow", regel: "Katoen met ventilatieband", beeld: TEGELS.senseKussen },
  { id: 23160, naam: "Hotel Verenkussen", regel: "Zachte buitenkant, stevige kern", beeld: TEGELS.hotelVeren },
];

const LAKENSETS: Opmaak[] = [
  { id: 20559, naam: "Bamboekatoen lakenset Desert Brown", beeld: TEGELS.desertBrown },
  { id: 20518, naam: "Bamboekatoen lakenset Ocean Teal", beeld: TEGELS.oceanTeal },
  { id: 19057, naam: "Bamboekatoen lakenset Cloud White", beeld: TEGELS.cloudWhite },
];

/**
 * Kan dit product zo de mand in? Alleen als er niets te kiezen valt dat ertoe doet: het staat op voorraad en heeft geen
 * maat of kleur. Verschillen de varianten alleen in aantal, dan gaat er één stuk in de mand. Een pre-order niet: dat hoort
 * de klant eerst te lezen, en dat staat op de productpagina.
 */
function mandregel(p: Product, naam: string, beeld: Beeld | null): CardProduct["mandregel"] {
  if (p.stockStatus !== "instock") return null;
  const alleenAantal = p.variations.every((v) => Object.keys(v.attributes).every((k) => k === "Aantal"));
  if (p.variations.length > 1 && !alleenAantal) return null;
  // Oplopend op prijs: de eerste is één stuk.
  const variatie = sortVariations([...p.variations])[0];
  // Een variabel product waarvan de varianten niet geladen zijn: eerst kiezen op de productpagina.
  if (!variatie && p.type === "variable") return null;
  if (variatie && variatie.stockStatus !== "instock") return null;
  return {
    productId: p.id,
    variationId: variatie?.id ?? 0,
    qty: 1,
    name: naam,
    variant: variatie ? variantText(variatie.attributes) : "",
    image: beeld?.src ?? p.images[0]?.src ?? null,
    priceCents: variatie?.priceCents ?? p.priceCents,
    href: `/product/${p.slug}`,
  };
}

/** "Bijna uitverkocht" komt niet uit de catalogus: die kent nog geen aantallen. */
const VOORRAAD = { instock: "op-voorraad", outofstock: "uitverkocht", onbackorder: "nalevering" } as const satisfies Record<Product["stockStatus"], CardProduct["voorraad"]>;

/**
 * De laagste prijs waarvoor je het nu echt kunt bestellen: een uitverkochte maat telt niet mee. Is alles uitverkocht, dan
 * de laagste prijs van de winkel.
 */
const laagstePrijs = (p: Product): number => {
  const teBestellen = p.variations.filter((v) => v.stockStatus !== "outofstock").map((v) => v.priceCents);
  return teBestellen.length > 0 ? Math.min(...teBestellen) : p.priceCents;
};

export function naarKaart(p: Product, o: Omit<Opmaak, "id" | "beeld"> & { beeld: Beeld | null }): CardProduct {
  const cents = laagstePrijs(p);
  return {
    slug: p.slug,
    naam: o.naam,
    regel: o.regel,
    href: `/product/${p.slug}`,
    prijsUsdCents: cents,
    prijsSrd: usdCentsToSrd(cents),
    beeld: o.beeld,
    voorraad: VOORRAAD[p.stockStatus],
    kleuren: [],
    mandregel: mandregel(p, o.naam, o.beeld),
  };
}

async function kaarten(lijst: Opmaak[]): Promise<CardProduct[]> {
  const views: FamilyView[] = await familyViews();
  const perId = new Map(views.flatMap((v) => v.swatches.map((s) => [s.product.id, s.product] as const)));
  // Een product dat niet (meer) in de winkel staat valt weg; het krijgt geen verzonnen prijs.
  return lijst.flatMap((o) => {
    const p = perId.get(o.id);
    return p ? [naarKaart(p, o)] : [];
  });
}

/** Een product met al zijn kleuren als één kaart: voor de zoekresultaten. Naam en beeld uit het ontwerp waar die er zijn. */
export function familieKaart(v: FamilyView): CardProduct {
  const ontwerp = HOOFDKUSSENS.find((o) => o.id === v.lead.id);
  const foto = v.lead.images[0];
  const kaart = naarKaart(v.lead, { naam: ontwerp?.naam ?? v.family.title, beeld: ontwerp?.beeld ?? (foto ? { src: foto.src, breedte: 584, hoogte: 732, alt: "" } : null) });
  const kleuren = v.swatches.filter((s) => s.member.hex).map((s) => ({ naam: s.member.color, hex: s.member.hex, uitverkocht: s.product.stockStatus === "outofstock" }));
  const cents = Math.min(...v.swatches.filter((s) => !v.inStock || s.product.stockStatus !== "outofstock").map((s) => laagstePrijs(s.product)));
  return { ...kaart, prijsUsdCents: cents, prijsSrd: usdCentsToSrd(cents), kleuren: kleuren.length > 1 ? kleuren : [], mandregel: v.swatches.length > 1 ? null : kaart.mandregel };
}

export const hoofdkussens = () => kaarten(HOOFDKUSSENS);
export const lakensets = () => kaarten(LAKENSETS);

/** Product ID's die nu te koop zijn. Het menu toont geen uitverkochte producten. */
export async function teKoop(): Promise<Map<number, Product>> {
  const views = await familyViews();
  return new Map(views.flatMap((v) => v.swatches.filter((s) => s.product.stockStatus !== "outofstock").map((s) => [s.product.id, s.product] as const)));
}

/**
 * LET OP: ontwerpdata, geen winkeldata. De sierkussens staan wel in Paper maar nog niet in WooCommerce (gecontroleerd op
 * 2 januari 2027 in de momentopname en de openbare Store API). Naam, kleur en het bedrag 1.365 komen uit Paper.
 * Ze kunnen daarom niet in de winkelmand: mandregel is leeg. Zodra de producten in de winkel staan, gaan ze als gewone
 * regel (met ID) in een lijst hierboven en verdwijnt dit stuk.
 */
const SIERKUSSENS_ONTWERP: [naam: string, beeld: string][] = [
  ["Terracotta", "terracotta"],
  ["Groen", "groen"],
  ["Olijf", "olijf"],
  ["Blauw", "blauw"],
  ["Lichtgrijs", "lichtgrijs"],
  ["Grijs Jacquard", "grijs-jacquard"],
  ["Blauw Jacquard", "blauw-jacquard"],
  ["Crème Jacquard", "creme-jacquard"],
];
const SIERKUSSEN_SRD_ONTWERP = 1365;

export const sierkussens = (): CardProduct[] =>
  (TOON_SIERKUSSENS ? SIERKUSSENS_ONTWERP : []).map(([naam, beeld]) => ({
    slug: `sierkussen-${beeld}`,
    naam: `Sierkussen ${naam}`,
    href: LINKS.sierkussens,
    prijsUsdCents: null,
    prijsSrd: SIERKUSSEN_SRD_ONTWERP,
    beeld: sierkussenTegel(beeld),
    voorraad: "op-voorraad",
    kleuren: [],
    mandregel: null,
  }));
