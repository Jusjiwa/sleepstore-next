"use client";
// Browserkant van de metingen: de Meta Pixel en de winkelgebeurtenissen voor Google Analytics (overgenomen van de
// december site). Alles is uit tot components/Tracking.tsx het aanzet; dat gebeurt nooit in de demo en nooit op een
// preview (zie lib/flags.ts). Elke actie krijgt een event id, zodat een latere koppeling met de Conversions API van
// Meta (server) dezelfde gebeurtenis kan ontdubbelen. Die serverkoppeling is in deze versie nog niet overgezet.
import type { CartLine } from "./cart";
import { gaEvent } from "./ga-client";

declare global {
  interface Window {
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown; callMethod?: (...a: unknown[]) => void };
    _fbq?: unknown;
  }
}

let config = { active: false };
export const configureTracking = (next: typeof config) => {
  config = next;
};

const canTrack = () => config.active;

/**
 * Zet de wachtrij van de Pixel klaar, nog zonder het script. Een gebeurtenis van vóór het laden (een productpagina
 * meldt zich eerder dan het script er is) blijft zo bewaard en gaat mee zodra loadPixel het script heeft geladen.
 */
export function initPixel(pixelId: string) {
  if (!canTrack() || window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as NonNullable<Window["fbq"]> & { queue: unknown[] };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  // Geen automatische klik- en metadata-events: alleen de events die wij bewust versturen.
  fbq("set", "autoConfig", false, pixelId);
  fbq("init", pixelId);
}

let scriptAdded = false;
/** Laadt het script van de Pixel één keer, asynchroon en buiten het kritieke renderpad. */
export function loadPixel() {
  if (!window.fbq || scriptAdded) return;
  scriptAdded = true;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
}

let lastPageView = "";
/** Eén PageView per daadwerkelijke routewissel (geen dubbele bij rerenders). */
export function trackPageView(path: string) {
  // De betaalpagina heeft een ordersleutel in de URL: die pagina melden we niet aan Meta.
  if (!canTrack() || !window.fbq || lastPageView === path || path.startsWith("/bestelling")) return;
  lastPageView = path;
  window.fbq("track", "PageView");
}

export const newEventId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
const recent = new Map<string, number>();

const GA_NAMES = { ViewContent: "view_item", AddToCart: "add_to_cart", InitiateCheckout: "begin_checkout" } as const;
/** Zelfde sleutel als de Meta catalogus van WooCommerce gebruikt: het ID van de variant, of van het product zonder varianten. */
const contentId = (l: CartLine) => String(l.variationId || l.productId);

/** ViewContent, AddToCart en InitiateCheckout: naar de Pixel en, onder de naam die GA4 kent, naar Google Analytics. */
export function trackCommerce(name: keyof typeof GA_NAMES, lines: Pick<CartLine, "productId" | "variationId" | "qty" | "name" | "variant" | "priceCents">[]) {
  if (lines.length === 0) return;
  // Bescherming tegen dubbele effecten (React Strict Mode, snelle rerenders): zelfde event binnen 1,5 s negeren.
  const key = name + JSON.stringify(lines.map((l) => [l.productId, l.variationId, l.qty])) + location.pathname;
  const now = Date.now();
  if (now - (recent.get(key) ?? 0) < 1500) return;
  recent.set(key, now);

  const value = lines.reduce((sum, l) => sum + l.priceCents * l.qty, 0) / 100;
  gaEvent(GA_NAMES[name], {
    currency: "USD",
    value,
    items: lines.map((l) => ({ item_id: contentId(l as CartLine), item_name: l.name, item_variant: l.variant, price: l.priceCents / 100, quantity: l.qty })),
  });
  if (!canTrack()) return;
  window.fbq?.(
    "track",
    name,
    {
      content_type: "product",
      content_ids: lines.map((l) => contentId(l as CartLine)),
      contents: lines.map((l) => ({ id: contentId(l as CartLine), quantity: l.qty, item_price: l.priceCents / 100 })),
      currency: "USD",
      value,
    },
    { eventID: newEventId() },
  );
}

/** Custom event na een echt aangemaakte, nog onbetaalde WooCommerce order. Dit is nadrukkelijk geen Purchase. */
export function trackOrderSubmitted(order: { orderNumber: string; totalCents: number }) {
  // Ook in Google Analytics een eigen gebeurtenis en geen "purchase": de bestelling is nog niet betaald.
  gaEvent("order_submitted", { currency: "USD", value: order.totalCents / 100, transaction_id: order.orderNumber });
  if (!canTrack()) return;
  window.fbq?.("trackCustom", "OrderSubmitted", { currency: "USD", value: order.totalCents / 100, order_id: order.orderNumber }, { eventID: newEventId() });
}
