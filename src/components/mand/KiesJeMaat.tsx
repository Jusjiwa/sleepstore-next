"use client";
// "Kies je maat" vanaf een kaart: een tik op een maat legt het product meteen in de mand.
import { useEffect } from "react";
import type { CartLine } from "@/lib/cart";
import { bedragKaart, dollars } from "@/lib/money";
import type { Maatkeuze } from "@/lib/view/types";
import { Heading } from "../Heading";
import { Paneel } from "../ui/Paneel";
import { MandFoto } from "./Winkelmand";

export function KiesJeMaat({ open, onSluit, naam, regel, beeld, maten, onKies }: { open: boolean; onSluit: () => void; naam: string; /** "Vierdelig" */ regel?: string; beeld?: string | null; maten: Maatkeuze[]; onKies: (regel: CartLine) => void }) {
  // "Toegevoegd" volgt op een tik: haal het alvast op, anders is er even niets te zien tussen de twee panelen.
  useEffect(() => void import("./MandVenster").catch(() => {}), []);
  return (
    <Paneel
      open={open}
      onSluit={onSluit}
      label={`Kies je maat: ${naam}`}
      plek="zij"
      kop={
        <div className="flex items-center gap-3 md:gap-4">
          <MandFoto src={beeld ?? null} className="h-17.5 w-14 md:h-20 md:w-16" />
          <div className="min-w-0">
            <p className="font-display text-titel">{naam}</p>
            {regel && <p className="letter-klein text-muted">{regel}</p>}
          </div>
        </div>
      }
    >
      <Heading className="letter-paneel mt-6">Kies je maat</Heading>
      <p className="text-tekst mt-1 text-muted">Tik op een maat, dan ligt hij in je winkelmand.</p>
      <ul className="mt-4 border-t border-line">
        {maten.map((m) => (
          <li key={m.naam} className="border-b border-line">
            <button type="button" disabled={m.uitverkocht} onClick={(e) => {
                // "Toegevoegd" komt op dezelfde plek: dit paneel vervaagt dan in plaats van weg te schuiven (globals.css).
                e.currentTarget.closest("dialog")!.dataset.maaktPlaats = "";
                onKies(m.regel);
              }} className="flex min-h-14 w-full items-center justify-between gap-4 text-left disabled:cursor-not-allowed enabled:active:bg-sand enabled:muis:bg-sand md:min-h-16">
              <span className={`text-knop font-bold ${m.uitverkocht ? "text-muted" : ""}`}>{m.naam}</span>
              {m.uitverkocht ? (
                <span className="letter-klein text-muted">Uitverkocht</span>
              ) : (
                <span className="whitespace-nowrap text-tekst">
                  <span className="sr-only">SRD </span>
                  {bedragKaart(m.regel.priceCents)} <span className="letter-klein ml-1 text-muted">{dollars(m.regel.priceCents)}</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </Paneel>
  );
}
