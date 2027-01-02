"use client";
// Kleine externe store voor de winkelmand en de status van de winkelmandpopup. Geen provider of state library nodig.
import { useSyncExternalStore } from "react";
import { onthoudBinnenkomst } from "./binnenkomst";
import { addLines, parseStoredCart, repriceLines, setLineQty, type CartLine } from "./cart";
import { meldReco, recoVan } from "./reco";

interface CartState {
  lines: CartLine[];
  open: boolean;
  /** false tot de opgeslagen mand is ingelezen; voorkomt een onterechte "mand is leeg" melding. */
  ready: boolean;
}

const KEY = "ss_cart_v1";
const EMPTY: CartState = { lines: [], open: false, ready: false };
let state: CartState = EMPTY;
let hydrated = false;
const listeners = new Set<() => void>();

function set(next: Partial<CartState>) {
  state = { ...state, ...next };
  if (next.lines) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.lines));
    } catch {
      /* opslag geblokkeerd: de mand werkt dan alleen in deze tab */
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!hydrated) {
    hydrated = true;
    // Het mandje in de kop staat op elke pagina met een mand, dus dit loopt bij elke binnenkomst.
    onthoudBinnenkomst();
    // Bestelt of wijzigt de klant in een ander tabblad, dan volgt deze mand: zo bestelt niemand dezelfde mand twee keer.
    window.addEventListener("storage", (e) => {
      if (e.key !== KEY && e.key !== null) return;
      state = { ...state, lines: parseStoredCart(e.newValue) };
      listeners.forEach((l) => l());
    });
    let stored: CartLine[] = [];
    try {
      stored = parseStoredCart(localStorage.getItem(KEY));
    } catch {
      /* geen toegang tot opslag */
    }
    queueMicrotask(() => set(stored.length ? { lines: stored, ready: true } : { ready: true }));
  }
  return () => {
    listeners.delete(listener);
  };
}

export const useCart = () => useSyncExternalStore(subscribe, () => state, () => EMPTY);

export const cart = {
  add: (lines: CartLine[]) => {
    set({ lines: addLines(state.lines, lines), open: true });
    // AddToCart: alleen bij echt toevoegen. De meetcode laadt apart, zodat hij de eerste weergave niet zwaarder maakt.
    void import("./meta-client").then((m) => m.trackCommerce("AddToCart", lines));
    meldReco(lines.flatMap((l) => recoVan(l) ?? []));
  },
  setQty: (key: string, qty: number) => set({ lines: setLineQty(state.lines, key, qty) }),
  /** Zet de prijzen van de winkel op de bewaarde regels; true als er iets veranderde. */
  reprice: (prices: Record<string, number | undefined>) => {
    const lines = repriceLines(state.lines, prices);
    if (lines === state.lines) return false;
    set({ lines });
    return true;
  },
  clear: () => set({ lines: [] }),
  open: () => set({ open: true }),
  close: () => set({ open: false }),
};
