"use client";
import { useState } from "react";
import { StilKnop } from "../ui/StilKnop";

const WISSEL = 0.84; // het deel van een beurt waarna de wissel begint (usp-rol in globals.css: 21,15 van de 25 procent)

/** Zet de USP regel op de telefoon stil. Valt de tik midden in een wissel, dan staat de volgende regel er meteen helemaal: nooit een halve of lege balk. */
export function UspStil() {
  const [stil, setStil] = useState(false);
  return (
    <StilKnop
      stil={stil}
      // De balk is 36 hoog; aanraken kan op 44. Naar beneden, want boven ligt de kop.
      className="after:absolute after:inset-x-0 after:top-0 after:-bottom-2"
      onWissel={(knop) => {
        setStil(!stil);
        if (stil) return;
        const regels = knop.nextElementSibling!;
        for (const klok of regels.getAnimations({ subtree: true })) {
          const beurt = Number(klok.effect!.getTiming().duration) / regels.children.length;
          const nu = Number(klok.currentTime);
          if ((nu % beurt) / beurt > WISSEL) klok.currentTime = Math.ceil(nu / beurt) * beurt;
        }
      }}
    />
  );
}
