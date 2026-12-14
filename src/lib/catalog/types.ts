// Productgegevens zoals de site ze gebruikt, los van het WooCommerce formaat. Bedragen in hele USD centen.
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
  images: ProductImage[];
  shortDescription: string;
  totalSales: number;
  variations: Variation[];
}
