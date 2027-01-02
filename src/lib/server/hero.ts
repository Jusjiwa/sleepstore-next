// Mag de homepage zeggen dat het kussen uit de hero er weer is? Alleen als het te koop en op voorraad is, en we dat zeker weten.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { winkel } from "@/lib/catalog";
import { CATALOG_TAG } from "@/lib/catalog/source";
import { productpagina } from "@/lib/catalog/winkel";
import { HERO } from "@/lib/view/home";
import { getEnv } from "./env";
import { createWooClient } from "./woo";

/**
 * De catalogus valt zonder winkel terug op de momentopname, en die kan verouderd zijn. Dus vraagt dit het de winkel zelf, hooguit eens
 * per vijf minuten en na elk signaal van de webhook. Geen antwoord is nee. Nooit een fout gooien: dan hield de homepage de vorige tekst.
 */
async function nogInDeWinkel(productId: number, variationId: number): Promise<boolean> {
  "use cache";
  cacheTag(CATALOG_TAG);
  try {
    const v = await createWooClient(getEnv()).getStockItem(productId, variationId);
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    return v.status === "publish" && v.purchasable && v.stock_status === "instock";
  } catch (e) {
    console.warn("[hero] voorraad onbekend", e instanceof Error ? e.message : "");
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
    return false;
  }
}

/** Eerst dezelfde voorraad als op de kaart en de productpagina; "Nog niet op voorraad" (nalevering) telt dus niet. */
export async function heroOpVoorraad(): Promise<boolean> {
  const pagina = productpagina(await winkel(), HERO.knop.href.split("/").pop()!);
  const v = pagina?.soort === "pagina" && pagina.product.varianten.find((x) => x.voorraad === "op-voorraad" || x.voorraad === "bijna-uitverkocht");
  if (!v || v.productId === null || v.variationId === null) return false;
  return getEnv().demoMode || nogInDeWinkel(v.productId, v.variationId);
}
