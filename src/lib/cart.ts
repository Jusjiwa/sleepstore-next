// Pure winkelmandlogica (getest in tests/cart.test.ts). De browseropslag staat in cart-store.ts.
// Een regel draagt naam, foto en prijs voor de weergave; bij het afrekenen bouwt de server de mand opnieuw op uit
// WooCommerce, dus een aangepaste prijs in de browser heeft geen effect.

/** Waar de browser de mand bewaart (localStorage). Het script in afrekenen/page.tsx leest hem ook. */
export const MAND_SLEUTEL = "ss_cart_v1";
export const MAX_QTY_PER_LINE = 20;
export const MAX_LINES = 30;

export interface CartLine {
  productId: number;
  /** 0 bij een product zonder varianten. */
  variationId: number;
  qty: number;
  name: string;
  /** "160/180 × 200 cm, Wit" */
  variant: string;
  image: string | null;
  priceCents: number;
  href: string;
  /** Via een aanbeveling toegevoegd: "cart:101" (plek en product waar hij bij stond). Gaat mee met de bestelling. */
  reco?: string;
}

/** Zelfde vorm als SleepStore Core: plek en product id. */
export const RECO = /^(cart|product|checkout):\d{1,10}$/;

export const lineKey = (l: Pick<CartLine, "productId" | "variationId">) => `${l.productId}:${l.variationId}`;
const clamp = (qty: number) => Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.trunc(qty)));

export function addLines(lines: CartLine[], add: CartLine[]): CartLine[] {
  const next = lines.map((l) => ({ ...l }));
  for (const a of add) {
    const existing = next.find((l) => lineKey(l) === lineKey(a));
    // De nieuwste prijs wint; waar hij vandaan kwam (reco) blijft van de eerste keer.
    if (existing) Object.assign(existing, { qty: clamp(existing.qty + a.qty), priceCents: a.priceCents });
    else if (next.length < MAX_LINES) next.push({ ...a, qty: clamp(a.qty) });
  }
  return next.filter((l) => l.qty > 0);
}

export function setLineQty(lines: CartLine[], key: string, qty: number): CartLine[] {
  return lines.map((l) => (lineKey(l) === key ? { ...l, qty: clamp(qty) } : l)).filter((l) => l.qty > 0);
}

/** Zet de prijzen van nu op een bewaarde mand. Geeft dezelfde lijst terug als er niets verandert. */
export function repriceLines(lines: CartLine[], prices: Record<string, number | undefined>): CartLine[] {
  const changed = (l: CartLine) => (prices[lineKey(l)] ?? l.priceCents) !== l.priceCents;
  return lines.some(changed) ? lines.map((l) => (changed(l) ? { ...l, priceCents: prices[lineKey(l)]! } : l)) : lines;
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const isStr = (v: unknown, max = 200): v is string => typeof v === "string" && v.length <= max;

/** Een foto van onszelf of uit de mediabibliotheek van de winkel; wat anders is wordt geen foto. */
const FOTO = /^(\/(?!\/)|https:\/\/[^/?#]+\/([^?#]*\/)?wp-content\/uploads\/)/;

/** Leest opgeslagen data defensief terug. */
export function parseStoredCart(raw: string | null): CartLine[] {
  try {
    const data: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(data)) return [];
    const out: CartLine[] = [];
    for (const d of data.slice(0, MAX_LINES) as Record<string, unknown>[]) {
      if (!d || !isNum(d.productId) || !isNum(d.variationId) || !isNum(d.qty) || !isNum(d.priceCents)) continue;
      if (!isStr(d.name) || !isStr(d.variant) || !isStr(d.href) || !d.href.startsWith("/product/") || !(d.image === null || isStr(d.image, 500))) continue;
      const line: CartLine = { productId: d.productId, variationId: d.variationId, qty: clamp(d.qty), name: d.name, variant: d.variant, image: d.image && FOTO.test(d.image) ? d.image : null, priceCents: d.priceCents, href: d.href, ...(isStr(d.reco) && RECO.test(d.reco) ? { reco: d.reco } : {}) };
      if (line.qty > 0 && !out.some((l) => lineKey(l) === lineKey(line))) out.push(line);
    }
    return out;
  } catch {
    return [];
  }
}

export const countItems = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty, 0);
export const subtotalCents = (lines: CartLine[]) => lines.reduce((n, l) => n + l.qty * l.priceCents, 0);
