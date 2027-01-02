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
