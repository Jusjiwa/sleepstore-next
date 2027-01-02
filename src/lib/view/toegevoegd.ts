import { lineKey, type CartLine } from "@/lib/cart";

/** Wat er tussen twee standen van de mand bij kwam, met alleen het aantal dat erbij kwam. Getest in tests/mand.test.ts. */
export function erbij(was: CartLine[], nu: CartLine[]): CartLine[] {
  return nu.flatMap((r) => {
    const meer = r.qty - (was.find((w) => lineKey(w) === lineKey(r))?.qty ?? 0);
    return meer > 0 ? [{ ...r, qty: meer }] : [];
  });
}
