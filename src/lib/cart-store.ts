"use client";
// Kleine externe store voor de winkelmand en de status van de winkelmandpopup. Geen provider of state library nodig.
import { useSyncExternalStore } from "react";
import { addLines, parseStoredCart, setLineQty, type CartLine } from "./cart";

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
  },
  setQty: (key: string, qty: number) => set({ lines: setLineQty(state.lines, key, qty) }),
  clear: () => set({ lines: [] }),
  open: () => set({ open: true }),
  close: () => set({ open: false }),
};
