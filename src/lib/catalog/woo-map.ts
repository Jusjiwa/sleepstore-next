// Zet WooCommerce REST v3 producten en variaties om naar het formaat van de site. Strikt: twijfel wordt weggelaten.
import { parseUsdToCents } from "@/lib/money";
import { parseContent, plain, safeUrl, specRows } from "./content";
import { sortVariations } from "./format";
import type { Product, StockStatus, Variation } from "./types";

interface WooAttr {
  name: string;
  option: string;
}
export interface WooProductRaw {
  id: number;
  slug: string;
  name: string;
  type: string;
  status: string;
  price: string;
  regular_price: string;
  stock_status: string;
  images: { src: string; alt?: string }[];
  short_description: string;
  description?: string;
  manage_stock?: boolean;
  stock_quantity?: number | null;
  low_stock_amount?: number | null;
  attributes?: { name: string; options?: string[]; variation?: boolean; visible?: boolean }[];
  categories?: { slug: string }[];
  total_sales?: number | string;
  /** Alleen de nummers. */
  variations?: number[];
}
export interface WooVariationRaw {
  id: number;
  parent_id?: number;
  status?: string;
  price: string;
  regular_price: string;
  stock_status: string;
  /** "parent": de voorraad wordt op het hoofdproduct bijgehouden. */
  manage_stock?: boolean | "parent";
  stock_quantity?: number | null;
  low_stock_amount?: number | null;
  attributes: WooAttr[];
  image?: { src?: string } | null;
}

const stock = (s: string): StockStatus => (s === "instock" || s === "onbackorder" ? s : "outofstock");

/**
 * Grens als er bij het product geen eigen grens staat. 2 is de standaard van WooCommerce; heeft de winkel een andere "Drempel lage
 * voorraad", pas hem dan hier aan. Het label van dit moment komt van Core zelf, via /api/voorraad.
 */
const LAAG = 2;
/** Zelfde regel als het openbare veld low_stock_remaining: alleen een aantal als het er weinig zijn. */
const left = (x: Pick<WooVariationRaw, "stock_status" | "manage_stock" | "stock_quantity" | "low_stock_amount">): { stockLeft?: number } => {
  const n = x.stock_quantity;
  const laag = x.stock_status === "instock" && x.manage_stock === true && typeof n === "number" && Number.isInteger(n) && n > 0 && n <= (x.low_stock_amount ?? LAAG);
  return laag ? { stockLeft: n } : {};
};

export const plainText = plain;

export function mapVariation(v: WooVariationRaw): Variation | null {
  const price = parseUsdToCents(v.price);
  if (price === null || price <= 0 || (v.status && v.status !== "publish")) return null;
  const regular = parseUsdToCents(v.regular_price) ?? price;
  return {
    id: v.id,
    attributes: Object.fromEntries(v.attributes.map((a) => [a.name, a.option])),
    priceCents: price,
    regularPriceCents: Math.max(regular, price),
    stockStatus: stock(v.stock_status),
    ...left(v),
    image: v.image?.src ? safeUrl(v.image.src) : null,
  };
}

export function mapProduct(p: WooProductRaw, variations: WooVariationRaw[]): Product | null {
  if (p.status !== "publish") return null;
  const vs = sortVariations(variations.map(mapVariation).filter((v): v is Variation => v !== null));
  const isVariable = p.type === "variable";
  if (isVariable && vs.length === 0) return null;
  const simplePrice = parseUsdToCents(p.price);
  if (!isVariable && (simplePrice === null || simplePrice <= 0)) return null;
  const regular = parseUsdToCents(p.regular_price);
  const anyStock = (s: StockStatus) => vs.some((v) => v.stockStatus === s);
  return {
    id: p.id,
    slug: p.slug,
    name: plain(p.name),
    type: isVariable ? "variable" : "simple",
    priceCents: isVariable ? Math.min(...vs.map((v) => v.priceCents)) : simplePrice!,
    regularPriceCents: isVariable ? null : regular,
    stockStatus: isVariable ? (anyStock("instock") ? "instock" : anyStock("onbackorder") ? "onbackorder" : "outofstock") : stock(p.stock_status),
    ...(isVariable ? {} : left(p)),
    images: p.images.map((i) => ({ src: safeUrl(i.src), alt: plain(i.alt ?? "") })),
    shortDescription: plainText(p.short_description),
    totalSales: Number(p.total_sales) || 0,
    variations: vs,
    content: parseContent(p.short_description, p.description ?? ""),
    specs: specRows((p.attributes ?? []).filter((a) => a.visible !== false).map((a) => ({ name: a.name, values: a.options ?? [], variation: !!a.variation }))),
    wooCategories: (p.categories ?? []).map((c) => c.slug),
  };
}
