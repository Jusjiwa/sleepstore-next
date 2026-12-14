// Zet WooCommerce REST v3 producten en variaties om naar het formaat van de site. Strikt: twijfel wordt weggelaten.
import { parseUsdToCents } from "@/lib/money";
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
  total_sales?: number | string;
}
export interface WooVariationRaw {
  id: number;
  status?: string;
  price: string;
  regular_price: string;
  stock_status: string;
  attributes: WooAttr[];
  image?: { src?: string } | null;
}

const stock = (s: string): StockStatus => (s === "instock" || s === "onbackorder" ? s : "outofstock");

/** Korte omschrijving als platte tekst. Opmaakresten (CSS, HTML commentaar) en leveranciersnamen gaan eruit. */
export function plainText(html: string): string {
  const text = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&amp;/g, "&")
    .replace(/&#038;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (/[{}]/.test(text)) return "";
  return text.replace(/\bDreamhouse\s*/g, "");
}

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
    image: v.image?.src || null,
  };
}

export function mapProduct(p: WooProductRaw, variations: WooVariationRaw[]): Product | null {
  if (p.status !== "publish") return null;
  const vs = variations.map(mapVariation).filter((v): v is Variation => v !== null);
  const isVariable = p.type === "variable";
  if (isVariable && vs.length === 0) return null;
  const simplePrice = parseUsdToCents(p.price);
  if (!isVariable && (simplePrice === null || simplePrice <= 0)) return null;
  const regular = parseUsdToCents(p.regular_price);
  const anyStock = (s: StockStatus) => vs.some((v) => v.stockStatus === s);
  return {
    id: p.id,
    slug: p.slug,
    name: p.name.replace(/&#8482;/g, "™").replace(/&amp;/g, "&"),
    type: isVariable ? "variable" : "simple",
    priceCents: isVariable ? Math.min(...vs.map((v) => v.priceCents)) : simplePrice!,
    regularPriceCents: isVariable ? null : regular,
    stockStatus: isVariable ? (anyStock("instock") ? "instock" : anyStock("onbackorder") ? "onbackorder" : "outofstock") : stock(p.stock_status),
    images: p.images.map((i) => ({ src: i.src, alt: i.alt ?? "" })),
    shortDescription: plainText(p.short_description),
    totalSales: Number(p.total_sales) || 0,
    variations: vs,
  };
}
