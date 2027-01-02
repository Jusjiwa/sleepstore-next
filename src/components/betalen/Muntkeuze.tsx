"use client";
import { useId } from "react";
import { muntenVan, onderMunt, type Bedragen, type Munt } from "@/lib/view/munt";
import { Keuzerij, Keuzevak } from "../ui/Keuzevak";

/** Drie vakken met hetzelfde totaal in SRD, dollar en euro; een munt zonder koers staat er niet bij. Hetzelfde onderdeel bij afrekenen en op het betaalscherm. */
export function Muntkeuze({ label, bedragen, gekozen, onKies }: { /** "In welke munt maak je over?" of "In welke munt betaal je?" */ label: string; bedragen: Bedragen; gekozen: Munt | null; onKies: (munt: Munt) => void }) {
  const groep = useId();
  return (
    <Keuzerij naam={label} className="grid grid-cols-3 gap-2 md:gap-3">
      {muntenVan(bedragen).map((m) => (
        <Keuzevak key={m} groep={groep} waarde={m} gekozen={gekozen === m} onKies={() => onKies(m)} className="min-h-18 flex-col items-center justify-center">
          <span className="text-knop font-bold">{m}</span>
          <span className="text-tekst font-medium text-muted in-data-laden:invisible">{onderMunt(m, bedragen)}</span>
        </Keuzevak>
      ))}
    </Keuzerij>
  );
}
