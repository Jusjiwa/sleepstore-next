"use client";
// Laadt de winkelmand pas bij het eerste openen, zodat hij de eerste weergave niet vertraagt. Onthoudt ook of de mand
// openging doordat er iets bij kwam: dan hoort eerst "Toegevoegd" te verschijnen.
import dynamic from "next/dynamic";
import { useState } from "react";
import type { CartLine } from "@/lib/cart";
import { useCart } from "@/lib/cart-store";
import { erbij } from "@/lib/view/toegevoegd";

const MandVenster = dynamic(() => import("../mand/MandVenster").then((m) => m.MandVenster), { ssr: false });

export function LazyCart() {
  const mand = useCart();
  const [vorig, setVorig] = useState(mand);
  // Ging de mand al open voordat dit onderdeel er was (trage telefoon), dan is hij meteen nodig.
  const [nodig, setNodig] = useState(mand.open);
  const [nieuw, setNieuw] = useState<CartLine[]>([]);
  const [toegevoegd, setToegevoegd] = useState(false);
  if (mand !== vorig) {
    setVorig(mand);
    if (mand.open && !vorig.open) {
      const extra = erbij(vorig.lines, mand.lines);
      setNodig(true);
      setToegevoegd(extra.length > 0);
      if (extra.length > 0) setNieuw(extra);
    }
  }
  return nodig ? <MandVenster nieuw={nieuw} toegevoegd={toegevoegd} naarMand={() => setToegevoegd(false)} /> : null;
}
