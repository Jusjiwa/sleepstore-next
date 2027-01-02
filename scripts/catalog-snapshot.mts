// Maakt src/data/catalog-snapshot.json opnieuw uit de openbare winkel API van WooCommerce (Store API, geen sleutels nodig).
// De site draait op deze momentopname zolang er geen WooCommerce sleutels zijn ingesteld (demo, preview, tests).
//   npm run snapshot            (standaard https://sleepstore.sr)
//   WOOCOMMERCE_URL=https://staging.voorbeeld npm run snapshot
import { readFileSync, writeFileSync } from "node:fs";
import { parseContent, plain, safeUrl, specRows } from "../src/lib/catalog/content.ts";
import { sortVariations } from "../src/lib/catalog/format.ts";

const BASE = (process.env.WOOCOMMERCE_URL || "https://sleepstore.sr").replace(/\/$/, "");
const OUT = new URL("../src/data/catalog-snapshot.json", import.meta.url);

interface StoreImage {
  src: string;
  alt: string;
  srcset?: string;
}
interface StoreAttr {
  name: string;
  has_variations: boolean;
  terms: { name: string; slug: string }[];
}
interface StoreProduct {
  id: number;
  name: string;
  slug: string;
  type: string;
  short_description: string;
  description: string;
  prices: { price: string; regular_price: string; currency_minor_unit: number };
  images: StoreImage[];
  categories: { slug: string }[];
  attributes: StoreAttr[];
  variations: { id: number; attributes: { name: string; value: string }[] }[];
  is_in_stock: boolean;
  is_on_backorder: boolean;
  is_purchasable: boolean;
  /** Aantal dat over is, alleen als het onder de grens "bijna uitverkocht" van de winkel zit. 0 bij uitverkocht. */
  low_stock_remaining: number | null;
}

async function get<T>(path: string): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${BASE}/wp-json/wc/store/v1${path}`, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${path}`);
      return (await res.json()) as T;
    } catch (e) {
      if (attempt >= 4) throw e;
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

/**
 * Originelen in de mediabibliotheek zijn soms heel groot (tot 12 MB). WordPress heeft van elke foto kleinere versies
 * in dezelfde verhouding (srcset): we nemen de grootste van hooguit 2048 px breed. Dat is ruim genoeg voor de site
 * en laadt snel in bij het verkleinen op de server.
 */
function sized(image: StoreImage): string {
  const options = (image.srcset ?? "")
    .split(",")
    .map((part) => part.trim().split(/\s+/))
    .map(([url, w]) => ({ url, w: parseInt(w ?? "", 10) }))
    .filter((o) => o.url && o.w > 0);
  const full = options.find((o) => o.url === image.src);
  if (full && full.w <= 2048) return safeUrl(image.src);
  const best = options.filter((o) => o.w <= 2048).sort((a, b) => b.w - a.w)[0];
  return safeUrl(best && best.w >= 990 ? best.url : image.src);
}

const cents = (amount: string, minor: number) => Math.round(Number(amount) * 10 ** (2 - minor));
const stock = (p: Pick<StoreProduct, "is_in_stock" | "is_on_backorder">) => (p.is_on_backorder ? "onbackorder" : p.is_in_stock ? "instock" : "outofstock");

/** Alleen meenemen als er echt nog een paar zijn: uitverkocht en "genoeg" hebben geen aantal. */
const left = (p: Pick<StoreProduct, "is_in_stock" | "is_on_backorder" | "low_stock_remaining">) =>
  p.is_in_stock && !p.is_on_backorder && Number.isInteger(p.low_stock_remaining) && p.low_stock_remaining! > 0 ? { stockLeft: p.low_stock_remaining! } : {};

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]);
      }
    }),
  );
  return out;
}

const raw: StoreProduct[] = [];
for (let page = 1; ; page++) {
  const batch = await get<StoreProduct[]>(`/products?per_page=100&page=${page}`);
  raw.push(...batch);
  if (batch.length < 100) break;
}

// Verkoopaantallen staan niet in de openbare API: die nemen we over uit de vorige momentopname (alleen voor de volgorde van "Veel gekocht").
let previous: { products: { id: number; totalSales?: number }[] } = { products: [] };
try {
  previous = JSON.parse(readFileSync(OUT, "utf8"));
} catch {
  /* eerste keer */
}
const sales = new Map(previous.products.map((p) => [p.id, p.totalSales ?? 0]));

const products = await pool(raw, 4, async (p) => {
  const variable = p.type === "variable";
  const variations = variable
    ? (
        await pool(p.variations, 4, async (v) => {
          const full = await get<StoreProduct>(`/products/${v.id}`);
          const price = cents(full.prices.price, full.prices.currency_minor_unit);
          if (!(price > 0) || !full.is_purchasable) return null;
          const attributes = Object.fromEntries(
            v.attributes.map((a) => {
              const terms = p.attributes.find((x) => x.name === a.name)?.terms ?? [];
              return [a.name, plain(terms.find((t) => t.slug === a.value)?.name ?? a.value)];
            }),
          );
          const image = full.images[0] ? sized(full.images[0]) : null;
          return {
            id: v.id,
            attributes,
            priceCents: price,
            regularPriceCents: Math.max(price, cents(full.prices.regular_price, full.prices.currency_minor_unit)),
            stockStatus: stock(full),
            ...left(full),
            image: image && (!p.images[0] || image !== sized(p.images[0])) ? image : null,
          };
        })
      ).filter((v) => v !== null)
    : [];
  sortVariations(variations);
  if (variable && variations.length === 0) return null;
  const price = variable ? Math.min(...variations.map((v) => v.priceCents)) : cents(p.prices.price, p.prices.currency_minor_unit);
  if (!(price > 0)) return null;
  const regular = cents(p.prices.regular_price, p.prices.currency_minor_unit);
  const any = (s: string) => variations.some((v) => v.stockStatus === s);
  const content = parseContent(p.short_description, p.description);
  return {
    id: p.id,
    slug: p.slug,
    name: plain(p.name),
    type: variable ? "variable" : "simple",
    priceCents: price,
    regularPriceCents: variable ? null : regular > price ? regular : null,
    stockStatus: variable ? (any("instock") ? "instock" : any("onbackorder") ? "onbackorder" : "outofstock") : stock(p),
    ...(variable ? {} : left(p)),
    images: p.images.map((i) => ({ src: sized(i), alt: plain(i.alt ?? "") })),
    shortDescription: content.intro,
    totalSales: sales.get(p.id) ?? 0,
    variations,
    content,
    specs: specRows(p.attributes.map((a) => ({ name: a.name, values: a.terms.map((t) => t.name), variation: a.has_variations }))),
    wooCategories: p.categories.map((c) => c.slug),
  };
});

const list = products.filter((p) => p !== null).sort((a, b) => a.id - b.id);
writeFileSync(OUT, JSON.stringify({ source: `${BASE} (Store API)`, fetchedAt: new Date().toISOString(), products: list }, null, 1) + "\n");
console.log(`${list.length} producten, ${list.reduce((n, p) => n + p.variations.length, 0)} varianten -> src/data/catalog-snapshot.json`);
