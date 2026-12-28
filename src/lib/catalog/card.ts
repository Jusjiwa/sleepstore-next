// Lichte gegevens voor een productkaart. Zo gaat er naar de browser (filters op de categoriepagina) alleen wat de
// kaart toont, niet het hele product met teksten en varianten.
import { optionLabel } from "./format";
import type { FamilyView } from "./index";

export interface CardColor {
  name: string;
  hex: string;
  /** Kleurgroep voor het filter: "Blauw" voor zowel Blauw als Pastel blauw. */
  group: string;
  href: string;
  image: string | null;
  inStock: boolean;
  /** Maten van deze kleur die nu te bestellen zijn. */
  sizes: string[];
}

export interface CardData {
  slug: string;
  title: string;
  /** Eén korte regel uitleg onder de naam. */
  tagline: string;
  type: string | null;
  /** Kleuren in de volgorde van de winkelstructuur; een product zonder kleuren heeft er één, zonder naam. */
  colors: CardColor[];
  /** Index in colors van de kleur die de kaart standaard toont: de eerste die op voorraad is. */
  lead: number;
  priceFromCents: number;
  /** true als er varianten met een andere prijs zijn ("Vanaf"). */
  from: boolean;
  /** Laagste normale prijs als die hoger is dan priceFromCents (aanbieding). */
  regularFromCents: number | null;
  inStock: boolean;
  preorder: boolean;
  isNew: boolean;
  sales: number;
}

const GROUPS: [RegExp, string][] = [
  [/wit|white|creme|bianco/i, "Wit"],
  [/grijs|antraciet|grey|gray/i, "Grijs"],
  [/zwart|black/i, "Zwart"],
  [/beige|taupe|bruin|brown|zand/i, "Bruin en beige"],
  [/blauw|teal|turquoise|nero|blue/i, "Blauw"],
  [/groen|green/i, "Groen"],
  [/roze|rood|pink|breccia/i, "Roze en rood"],
  [/paars|bloemen/i, "Paars"],
];
export const GROUP_HEX: Record<string, string> = { Wit: "#f7f6f2", Grijs: "#a2a19d", Zwart: "#1d1c1b", "Bruin en beige": "#a48a72", Blauw: "#4f74a8", Groen: "#4f7c5b", "Roze en rood": "#d9818f", Paars: "#6e5189" };
export const colorGroup = (name: string) => GROUPS.find(([re]) => re.test(name))?.[1] ?? "";

const sizeOrder = (s: string) => Number(/\d+/.exec(s)?.[0] ?? 0) * 1000 + Number(/×\s*(\d+)/.exec(s)?.[1] ?? 0);
export const sortSizes = (sizes: string[]) => [...new Set(sizes)].sort((a, b) => sizeOrder(a) - sizeOrder(b));

export function toCard(view: FamilyView): CardData {
  const colors = view.swatches.map(({ member, product }): CardColor => {
    // Kleur als keuze binnen één product (dekbedset in Beige en Taupe): die tellen ook mee voor het kleurfilter.
    const inner = [...new Set(product.variations.map((v) => v.attributes.Kleur).filter(Boolean))];
    return {
      name: member.color,
      hex: member.hex,
      group: colorGroup(member.color || inner.join(" ")),
      href: `/product/${product.slug}`,
      image: product.images[0]?.src ?? null,
      inStock: product.stockStatus !== "outofstock",
      sizes: sortSizes(product.variations.filter((v) => v.stockStatus !== "outofstock" && v.attributes.Maat).map((v) => optionLabel(v.attributes.Maat).main)),
    };
  });
  const all = view.swatches.flatMap((s) => (s.product.variations.length ? s.product.variations.map((v) => ({ price: v.priceCents, regular: v.regularPriceCents })) : [{ price: s.product.priceCents, regular: s.product.regularPriceCents ?? s.product.priceCents }]));
  const lowest = all.reduce((a, b) => (b.price < a.price ? b : a));
  return {
    slug: view.family.slug,
    title: view.family.title,
    tagline: view.family.tagline,
    type: view.family.type ?? null,
    colors,
    lead: Math.max(0, view.swatches.findIndex((s) => s.product.id === view.lead.id)),
    priceFromCents: view.priceFromCents,
    from: new Set(all.map((x) => x.price)).size > 1,
    regularFromCents: lowest.regular > lowest.price ? lowest.regular : null,
    inStock: view.inStock,
    preorder: view.inStock && view.lead.stockStatus === "onbackorder",
    isNew: view.swatches.some((s) => s.product.wooCategories.includes("nieuw")),
    sales: view.swatches.reduce((n, s) => n + s.product.totalSales, 0),
  };
}
