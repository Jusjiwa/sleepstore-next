// Vaste voorbeelden voor de tests van de catalogus. Prijzen en voorraad staan hier, niet uit de momentopname: die verandert mee
// met de winkel. De momentopname gebruiken we alleen om te controleren dat ID's en slugs bestaan.
import snapshot from "@/data/catalog-snapshot.json";
import { metWinkelfotos } from "@/lib/catalog/fotos";
import type { Product, StockStatus, Variation } from "@/lib/catalog/types";

export const MOMENTOPNAME = metWinkelfotos(snapshot.products as unknown as Product[], "");

type V = [id: number, keuzes: Record<string, string>, dollars: number, voorraad?: StockStatus, over?: number];
const variatie = ([id, attributes, dollars, stockStatus = "instock", over]: V): Variation => ({ id, attributes, priceCents: dollars * 100, regularPriceCents: dollars * 100, stockStatus, ...(over ? { stockLeft: over } : {}), image: null });

export function product(id: number, varianten: V[] | number, extra: Partial<Product> = {}): Product {
  const variations = typeof varianten === "number" ? [] : varianten.map(variatie);
  const status = variations.length ? (variations.some((v) => v.stockStatus === "instock") ? "instock" : variations[0].stockStatus) : "instock";
  return {
    id,
    slug: `p${id}`,
    name: `P${id}`,
    type: variations.length ? "variable" : "simple",
    priceCents: typeof varianten === "number" ? varianten * 100 : Math.min(...variations.map((v) => v.priceCents)),
    regularPriceCents: null,
    stockStatus: status,
    images: [{ src: `https://sleepstore.sr/wp-content/uploads/2026/01/foto-${id}.jpg`, alt: "" }],
    shortDescription: "",
    totalSales: 0,
    variations,
    content: { intro: "", details: [], story: [] },
    specs: [],
    wooCategories: [],
    ...extra,
  };
}
