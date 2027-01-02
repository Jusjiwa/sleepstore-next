// Koppelt de vaste winkelstructuur (config/structure.ts) aan de productgegevens uit WooCommerce.
import "server-only";
import { CATEGORIES, FAMILIES, getCategory, type Category, type Family, type Member } from "@/config/structure";
import { koersVoorWeergave } from "@/lib/server/winkelbedragen";
import { getCatalog } from "./source";
import type { Product } from "./types";
import { bouwWinkel, type WinkelProduct } from "./winkel";

export type { Product, Variation, ProductImage, StockStatus } from "./types";

export interface Swatch {
  member: Member;
  product: Product;
}

export interface FamilyView {
  family: Family;
  /** De kleuren die in WooCommerce bestaan, in de volgorde van de structuur. */
  swatches: Swatch[];
  /** Het product dat de kaart toont en waar hij naartoe linkt: de eerste kleur die op voorraad is. */
  lead: Product;
  priceFromCents: number;
  inStock: boolean;
}

const available = (p: Product) => p.stockStatus !== "outofstock";

function view(family: Family, byId: Map<number, Product>): FamilyView | null {
  const swatches = family.members.flatMap((member) => {
    const product = byId.get(member.productId);
    return product ? [{ member, product }] : [];
  });
  if (swatches.length === 0) return null;
  const lead = (swatches.find((s) => available(s.product)) ?? swatches[0]).product;
  return {
    family,
    swatches,
    lead,
    priceFromCents: Math.min(...swatches.map((s) => s.product.priceCents)),
    inStock: swatches.some((s) => available(s.product)),
  };
}

/** Producten, met de koers van de winkel klaargezet voor elke prijs die hierna op de pagina komt. */
async function metKoers(): Promise<Product[]> {
  const [producten] = await Promise.all([getCatalog(), koersVoorWeergave()]);
  return producten;
}

async function index() {
  const products = await metKoers();
  return new Map(products.map((p) => [p.id, p]));
}

export async function familyViews(filter: (f: Family) => boolean = () => true): Promise<FamilyView[]> {
  const byId = await index();
  return FAMILIES.filter(filter)
    .map((f) => view(f, byId))
    .filter((v): v is FamilyView => v !== null)
    // Op voorraad eerst; binnen die groep de volgorde van de structuur.
    .sort((a, b) => Number(b.inStock) - Number(a.inStock));
}

export async function familyView(slug: string): Promise<FamilyView | null> {
  const f = FAMILIES.find((x) => x.slug === slug);
  return f ? view(f, await index()) : null;
}

export interface ProductPageData {
  product: Product;
  family: Family;
  category: Category;
  /** De kleur van dit product binnen de familie (leeg als het product geen kleuren heeft). */
  member: Member;
  swatches: Swatch[];
}

export async function productPage(slug: string): Promise<ProductPageData | null> {
  const byId = await index();
  const product = [...byId.values()].find((p) => p.slug === slug);
  if (!product) return null;
  const family = FAMILIES.find((f) => f.members.some((m) => m.productId === product.id));
  if (!family) return null;
  const v = view(family, byId)!;
  return {
    product,
    family,
    category: getCategory(family.category)!,
    member: family.members.find((m) => m.productId === product.id)!,
    swatches: v.swatches,
  };
}

/** Alle productslugs voor generateStaticParams en de sitemap. */
export async function allProductSlugs(): Promise<string[]> {
  const byId = await index();
  return FAMILIES.flatMap((f) => f.members.map((m) => byId.get(m.productId)?.slug)).filter((s): s is string => !!s);
}

export { CATEGORIES };

/**
 * De eigen catalogus van de site (V1). Lezen met de functies uit ./winkel: kaartenIn, productpagina, laagstePrijs en zo.
 * Producten die nog niet in WooCommerce staan (sierkussens) hebben status "notConfigured". Ze zitten erbij in de demo en op
 * een preview, zodat de eigenaar het ontwerp ziet, en nooit op de echte winkel (VERCEL_ENV production).
 */
export async function winkel(): Promise<WinkelProduct[]> {
  return bouwWinkel(await metKoers(), { ontwerp: process.env.VERCEL_ENV !== "production" });
}
