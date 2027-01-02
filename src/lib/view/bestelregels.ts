// Alleen voor de server. De regels van een geplaatste bestelling zoals het betaalscherm ze toont: met onze naam, kleur, maat en foto als het
// product nog in de winkel staat, en anders met de naam uit de bestelling.
import { keuzeTekst, type WinkelProduct } from "@/lib/catalog/winkel";
import type { CustomerPaymentView } from "@/lib/payment";

export interface Bestelregel {
  productId: number;
  variationId: number;
  qty: number;
  name: string;
  variant: string;
  image: string | null;
  priceCents: number;
  totaalCents: number;
}

export const bestelregels = (winkel: WinkelProduct[], lines: CustomerPaymentView["lines"]): Bestelregel[] =>
  lines.map((l, i) => {
    const basis = { qty: l.qty, priceCents: Math.round(l.totalCents / Math.max(1, l.qty)), totaalCents: l.totalCents };
    const product = l.productId ? winkel.find((p) => p.varianten.some((v) => v.productId === l.productId)) : undefined;
    const variant = product?.varianten.find((v) => v.productId === l.productId && v.variationId === (l.variationId ?? 0));
    if (!product || !variant) {
      // Een eigen nummer als de winkel er geen stuurt, want de lijst op het scherm heeft per regel een sleutel nodig.
      return { ...basis, productId: l.productId ?? 0, variationId: l.variationId ?? -i - 1, name: l.name, variant: "", image: product?.beeld?.src ?? null };
    }
    const beeld = product.kleuren.find((k) => k.naam === variant.kleur)?.beeld ?? product.beeld;
    return { ...basis, productId: l.productId!, variationId: l.variationId ?? 0, name: product.naam, variant: keuzeTekst(variant), image: beeld?.src ?? null };
  });
