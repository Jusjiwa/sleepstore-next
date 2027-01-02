// Actuele voorraad voor een productpagina die vooraf gebouwd is. Ook voor de browser: haal voorraadHref(ids) op na het laden en geef
// het antwoord aan voorraadNu. Mislukt het, houd dan de voorraad die al op de pagina staat.
import type { Voorraad } from "./winkel";

interface Rij {
  id: number;
  inStock: boolean;
  low: boolean;
}
export type VoorraadRij = Rij & { variations?: Rij[] };
export type VoorraadAntwoord = { ok: true; products: VoorraadRij[] } | { ok: false; code: string; message: string };

export const MAX_VOORRAAD_IDS = 30;
/** Alle WooCommerce product ID's van de pagina (elke kleur). Gesorteerd, zodat iedereen hetzelfde bewaarde antwoord krijgt. */
export const voorraadHref = (productIds: number[]) => `/api/voorraad?ids=${[...new Set(productIds)].sort((a, b) => a - b).slice(0, MAX_VOORRAAD_IDS).join(",")}`;

/** De voorraad van één variant volgens het antwoord. Staat hij er niet in, dan blijft het wat het was. */
export function voorraadNu(variant: { productId: number; variationId: number; voorraad: Voorraad }, products: VoorraadRij[]): Voorraad {
  const product = products.find((p) => p.id === variant.productId);
  const rij = variant.variationId ? product?.variations?.find((v) => v.id === variant.variationId) : product;
  if (!rij) return variant.voorraad;
  if (!rij.inStock) return "uitverkocht";
  if (rij.low) return "bijna-uitverkocht";
  return variant.voorraad === "nalevering" ? "nalevering" : "op-voorraad";
}
