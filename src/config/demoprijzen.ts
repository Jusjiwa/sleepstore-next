// De afgesproken prijzen van de hoofdkussens (eigenaar, 2 januari 2027), per variant in WooCommerce. Hele dollars.
// WooCommerce blijft de bron van elke prijs. Deze tabel wordt op precies twee plekken gelezen:
// 1. De demo (lib/catalog/source.ts). De echte winkel heeft nog een actieprijs en nog geen bundelprijzen; zo laat de demo zien wat het wordt.
//    Buiten de demo doet de tabel niets, ook niet als de winkel even niet antwoordt.
// 2. npm run test:livegang. Die zegt welke prijs in de winkel nog anders is.
// Verandert een prijs, pas hem dan in WooCommerce aan en hier.
// Geen imports met een alias: scripts/livegang.mts en de browsertests lezen dit bestand buiten Next om.
import type { Product } from "../lib/catalog/types";

export interface Kussenprijs {
  productId: number;
  slug: string;
  /** Elk aantal dat de site toont. De korting zit in de prijs van de bundel. */
  varianten: { id: number; aantal: number; usd: number }[];
}

export const KUSSENPRIJZEN: Kussenprijs[] = [
  { productId: 23161, slug: "cryotex-orthiflex-pillow", varianten: [{ id: 23194, aantal: 1, usd: 89 }, { id: 23195, aantal: 2, usd: 178 }] },
  { productId: 19021, slug: "cryotex-cooling-pillow", varianten: [{ id: 19122, aantal: 1, usd: 58 }, { id: 19123, aantal: 2, usd: 104 }] },
  { productId: 23162, slug: "3d-sense-cotton-pillow", varianten: [{ id: 23196, aantal: 1, usd: 48 }, { id: 23197, aantal: 2, usd: 91 }, { id: 23198, aantal: 4, usd: 173 }] },
  { productId: 23160, slug: "hotel-verenkussen", varianten: [{ id: 23192, aantal: 1, usd: 48 }] },
];

const CENTEN = new Map(KUSSENPRIJZEN.flatMap((k) => k.varianten.map((v) => [v.id, v.usd * 100])));

/** Alleen voor de demo: dezelfde producten met de afgesproken kussenprijzen, zonder actieprijs. De rest blijft zoals de winkel het gaf. */
export const metDemoprijzen = (producten: Product[]): Product[] =>
  producten.map((p) => {
    if (!p.variations.some((v) => CENTEN.has(v.id))) return p;
    const variations = p.variations.map((v) => {
      const cents = CENTEN.get(v.id);
      return cents === undefined ? v : { ...v, priceCents: cents, regularPriceCents: cents };
    });
    return { ...p, variations, priceCents: Math.min(...variations.map((v) => v.priceCents)) };
  });
