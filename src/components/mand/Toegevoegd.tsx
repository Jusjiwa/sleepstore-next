"use client";
import type { CartLine } from "@/lib/cart";
import { CheckIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { MandFoto, Muntprijs } from "./Winkelmand";

/** Het paneel dat verschijnt zodra er iets in de mand gaat. */
export function Toegevoegd({ open, regels, onMand, onSluit }: { open: boolean; /** Wat er net bij kwam, met het aantal dat erbij kwam. */ regels: CartLine[]; onMand: () => void; onSluit: () => void }) {
  return (
    <Paneel
      open={open}
      onSluit={onSluit}
      label="Toegevoegd"
      plek="zij"
      kop={
        <p role="status" className="letter-paneel flex items-center gap-3">
          <CheckIcon className="size-6 text-ok" />
          Toegevoegd
        </p>
      }
    >
      <ul className="mt-4 grid gap-4">
        {regels.map((r) => (
          <li key={`${r.productId}:${r.variationId}`} className="flex gap-4">
            <MandFoto src={r.image} className="h-25 w-20 md:h-30 md:w-24" />
            <div className="min-w-0 self-center">
              <p className="font-display text-titel">{r.name}</p>
              {r.variant && <p className="letter-klein mt-1 text-muted">{r.variant}</p>}
              <p className="mt-2">
                <Muntprijs cents={r.priceCents * r.qty} />
              </p>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid gap-2">
        <Knop
          vol
          onClick={(e) => {
            // Op de telefoon komt de mand op dezelfde plek: dit blad vervaagt dan in plaats van weg te schuiven (globals.css). Op desktop staat hij
            // in het midden, en gaat dit paneel gewoon terug naar rechts.
            if (!matchMedia("(min-width: 48rem)").matches) e.currentTarget.closest("dialog")!.dataset.maaktPlaats = "";
            onMand();
          }}
        >
          Naar winkelmand
        </Knop>
        <Knop soort="tweede" vol onClick={onSluit}>
          Verder winkelen
        </Knop>
      </div>
    </Paneel>
  );
}
