"use client";
// Laadt de winkelmand pas na de eerste weergave, zodat hij die niet vertraagt. Onthoudt ook of de mand
// openging doordat er iets bij kwam: dan hoort eerst "Toegevoegd" te verschijnen.
import { useState } from "react";
import type { CartLine } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { erbij } from "@/lib/view/toegevoegd";
import { useVooraf } from "@/lib/vooraf";
import { Later } from "../ui/Later";

export const laadMand = () => import("../mand/MandVenster").then((m) => m.MandVenster);

export function LazyCart() {
  const mand = useCart();
  const [vorig, setVorig] = useState(mand);
  useVooraf(laadMand);
  const [nieuw, setNieuw] = useState<CartLine[]>([]);
  const [toegevoegd, setToegevoegd] = useState(false);
  if (mand !== vorig) {
    setVorig(mand);
    if (mand.open && !vorig.open) {
      const extra = erbij(vorig.lines, mand.lines);
      setToegevoegd(extra.length > 0);
      if (extra.length > 0) setNieuw(extra);
    }
  }
  return <Later laad={laadMand} open={mand.open} sluit={cart.close} mislukt={toegevoegd ? "Toegevoegd" : undefined} geef={{ nieuw, toegevoegd, naarMand: () => setToegevoegd(false) }} />;
}
