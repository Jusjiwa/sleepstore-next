// Bron van de productgegevens. Met WooCommerce sleutels: live uit de REST API v3 (server side, gecachet en ververst
// op signaal van de webhook). Zonder sleutels (demo, lokaal, tests): de momentopname in src/data/catalog-snapshot.json.
// Bezoekers raken WordPress nooit: pagina's worden statisch gemaakt en bewaard.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ALL_PRODUCT_IDS } from "@/config/structure";
import snapshot from "@/data/catalog-snapshot.json";
import { getEnv, wooConfigured } from "../server/env";
import { metWinkelfotos } from "./fotos";
import type { Product } from "./types";
import { mapProduct, type WooProductRaw, type WooVariationRaw } from "./woo-map";

export const CATALOG_TAG = "catalog";

async function wooGet<T>(path: string): Promise<T> {
  const env = getEnv();
  const auth = `Basic ${Buffer.from(`${env.woo.key}:${env.woo.secret}`).toString("base64")}`;
  const res = await fetch(`${env.woo.url}/wp-json/wc/v3${path}`, {
    headers: { Authorization: auth, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`woo_${res.status}`);
  return (await res.json()) as T;
}

const VARIATION_FIELDS = "id,parent_id,status,price,regular_price,stock_status,manage_stock,stock_quantity,low_stock_amount,attributes,image";

/** Per honderd en na elkaar: tientallen verzoeken tegelijk legden de winkel stil, ook voor de bestelling die liep. */
async function getAll<T>(ids: number[], path: string): Promise<T[]> {
  const all: T[] = [];
  for (let i = 0; i < ids.length; i += 100) all.push(...(await wooGet<T[]>(`${path}&per_page=100&include=${ids.slice(i, i + 100).join(",")}`)));
  return all;
}

export async function loadLive(): Promise<Product[]> {
  const raw = await getAll<WooProductRaw>([...new Set(ALL_PRODUCT_IDS)], "/products?status=publish");
  // /variations geeft varianten van alle producten samen (WooCommerce 10.3 en nieuwer).
  const variations = await getAll<WooVariationRaw>(raw.flatMap((p) => p.variations ?? []), `/variations?_fields=${VARIATION_FIELDS}`);
  return raw.map((p) => mapProduct(p, variations.filter((v) => v.parent_id === p.id))).filter((p): p is Product => p !== null);
}

/** Alle producten van de winkelstructuur. Valt live ophalen uit, dan de momentopname (de site blijft werken). */
export async function getCatalog(): Promise<Product[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  // Foto's volgen het ingestelde adres van de winkel, ook bij de momentopname: verhuist WordPress, dan verhuizen ze mee.
  const winkel = getEnv().woo.url;
  const momentopname = () => metWinkelfotos(snapshot.products as Product[], winkel);
  if (wooConfigured()) {
    try {
      const live = await loadLive();
      cacheLife("hours");
      return metWinkelfotos(live, winkel);
    } catch (e) {
      console.error("catalog_live_failed", e instanceof Error ? e.message : "unknown");
      cacheLife("minutes"); // straks opnieuw proberen, niet pas over een uur
      return momentopname();
    }
  }
  cacheLife("hours");
  return momentopname();
}
