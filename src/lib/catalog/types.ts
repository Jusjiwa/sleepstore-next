// Productgegevens zoals de site ze gebruikt, los van het WooCommerce formaat. Bedragen in hele USD centen.
import type { ProductContent } from "./content";

export type StockStatus = "instock" | "outofstock" | "onbackorder";

export interface ProductImage {
  src: string;
  alt: string;
}

export interface Variation {
  id: number;
  /** Bijvoorbeeld { Maat: "160/180 x 200 cm", Kleur: "Beige" }. */
  attributes: Record<string, string>;
  priceCents: number;
  regularPriceCents: number;
  stockStatus: StockStatus;
  /** Hoeveel er nog over zijn, alleen als de winkel zegt dat het er weinig zijn. Anders leeg: dan kennen we geen aantal. */
  stockLeft?: number;
  image: string | null;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  type: "simple" | "variable";
  /** Laagste prijs (variabel product) of de prijs (enkel product). */
  priceCents: number;
  /** Alleen bij een enkel product: de normale prijs als die hoger is dan de prijs (aanbieding). */
  regularPriceCents: number | null;
  stockStatus: StockStatus;
  /** Alleen bij een enkel product, zie Variation. */
  stockLeft?: number;
  images: ProductImage[];
  shortDescription: string;
  totalSales: number;
  variations: Variation[];
  /** Verhaalblokken en uitklappers uit de productteksten van de winkel. */
  content: ProductContent;
  /** Specificaties: kenmerken die geen keuze zijn. */
  specs: [string, string][];
  /** Slugs van de WooCommerce categorieën (ook labels als "sale", "nieuw" en "populair"). */
  wooCategories: string[];
}
