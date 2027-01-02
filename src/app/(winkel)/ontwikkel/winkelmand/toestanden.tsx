"use client";
import { useState } from "react";
import { Winkelmand } from "@/components/mand/Winkelmand";
import { setLineQty, type CartLine } from "@/lib/cart";
import type { Mandinfo } from "@/lib/view/mandinfo";
import { AANRADERS } from "@/lib/view/voorbeelden";

const niets = () => {};

/** De mand los van de echte mand: aantallen wijzigen kan, afrekenen doet hier niets. */
export function MandVoorbeeld({ begin, ingelogd, zonder = false, regelinfo }: { begin: CartLine[]; ingelogd?: boolean; zonder?: boolean; regelinfo?: Mandinfo["regels"] }) {
  const [regels, setRegels] = useState(begin);
  return (
    <div className="max-h-205 w-full max-w-176 overflow-y-auto rounded-xl border border-line max-md:h-211">
      <Winkelmand regels={regels} aanraders={zonder ? [] : AANRADERS} ingelogd={ingelogd} regelinfo={regelinfo} onAantal={(sleutel, aantal) => setRegels((r) => setLineQty(r, sleutel, aantal))} onSluit={niets} onAfrekenen={niets} />
    </div>
  );
}
