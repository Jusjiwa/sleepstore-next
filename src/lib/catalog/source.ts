// Bron van de productgegevens. Met WooCommerce sleutels: live uit de REST API v3 (server side, gecachet en ververst
// op signaal van de webhook). Zonder sleutels (demo, lokaal, tests): de momentopname in src/data/catalog-snapshot.json.
// Bezoekers raken WordPress nooit: pagina's worden statisch gemaakt en bewaard.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { ALL_PRODUCT_IDS } from "@/config/structure";
import snapshot from "@/data/catalog-snapshot.json";
import { getEnv, wooConfigured } from "../server/env";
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

async function loadLive(): Promise<Product[]> {
  const ids = [...new Set(ALL_PRODUCT_IDS)];
  const raw: WooProductRaw[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    raw.push(...(await wooGet<WooProductRaw[]>(`/products?include=${ids.slice(i, i + 100).join(",")}&per_page=100&status=publish`)));
  }
  const products = await Promise.all(
    raw.map(async (p) => mapProduct(p, p.type === "variable" ? await wooGet<WooVariationRaw[]>(`/products/${p.id}/variations?per_page=100`) : [])),
  );
  return products.filter((p): p is Product => p !== null);
}

/** Alle producten van de winkelstructuur. Valt live ophalen uit, dan de momentopname (de site blijft werken). */
export async function getCatalog(): Promise<Product[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  if (wooConfigured()) {
    try {
      return await loadLive();
    } catch (e) {
      console.error("catalog_live_failed", e instanceof Error ? e.message : "unknown");
    }
  }
  return snapshot.products as Product[];
}
