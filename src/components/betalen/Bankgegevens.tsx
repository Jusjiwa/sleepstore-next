"use client";
import { useEffect, useRef, useState } from "react";
import type { Transfer } from "@/lib/payment";
import type { Munt } from "@/lib/view/munt";
import { Heading } from "../Heading";
import { CheckIcon, CopyIcon } from "../Icons";

const GEKOPIEERD = 2500; // ms dat er "Gekopieerd" staat

/** Zet tekst op het klembord. "gelukt" staat er 2,5 seconden; "mislukt" blijft staan, want dan moet de klant het zelf doen. */
export function useKopieer(): { stand: "rust" | "gelukt" | "mislukt"; kopieer: (tekst: string) => Promise<void>; rust: () => void } {
  const [stand, setStand] = useState<"rust" | "gelukt" | "mislukt">("rust");
  const klok = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(klok.current), []);
  const kopieer = async (tekst: string) => {
    clearTimeout(klok.current);
    try {
      await navigator.clipboard.writeText(tekst);
    } catch {
      return setStand("mislukt");
    }
    setStand("gelukt");
    klok.current = setTimeout(() => setStand("rust"), GEKOPIEERD);
  };
  return { stand, kopieer, rust: () => setStand("rust") };
}

/** Mag de browser niet kopiëren, dan zegt dit wat de klant zelf kan doen. */
const ZelfKopieren = () => (
  <p role="alert" className="letter-klein mt-1 font-bold text-accent">
    Selecteer de tekst en kopieer hem zelf.
  </p>
);

function Rij({ naam, waarde, kopie = waarde }: { naam: string; waarde: string; kopie?: string }) {
  const { stand, kopieer } = useKopieer();
  const knop = { rust: "Kopieer", gelukt: "Gekopieerd", mislukt: "Lukt niet" }[stand];
  return (
    <div className="flex items-center gap-3 border-t border-line py-3">
      <div className="min-w-0 flex-1">
        <p className="letter-klein text-muted">{naam}</p>
        <p className="select-all break-words text-titel-t font-bold tabular-nums md:text-titel">{waarde}</p>
        {stand === "mislukt" && <ZelfKopieren />}
      </div>
      <button type="button" onClick={() => kopieer(kopie)} aria-label={`${knop} ${naam}`} className="knop shrink-0 border border-ink px-4! muis:bg-sand">
        {stand === "gelukt" ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
        <span aria-live="polite" data-maat={"Kopieer\nGekopieerd\nLukt niet"} className="vaste-maat">{knop}</span>
      </button>
    </div>
  );
}

/** Rekening, naam, bedrag en omschrijving voor één munt, elk met een knop om te kopiëren. Alles komt van de server, ook het bedrag. */
export function Bankgegevens({ munt, gegevens, voorAnder = false }: { munt: Munt; gegevens: Transfer; /** Op de pagina voor iemand anders die betaalt. */ voorAnder?: boolean }) {
  const o = gegevens.options.find((x) => x.currency === munt);
  if (!o) return null;
  return (
    <div className="rounded-xl border border-line px-4 py-2 md:px-6">
      {/* Bij de klant staat dit onder "1. Maak het bedrag over", bij iemand anders direct onder de titel van de pagina. */}
      <Heading as={voorAnder ? "h2" : "h3"} className="letter-titel py-3">{`Betalen in ${munt} bij ${gegevens.bank}`}</Heading>
      {/* Een andere munt is een ander vak: zo blijft "Gekopieerd" niet bij het vorige nummer staan. */}
      <div key={munt}>
        <Rij naam={`${gegevens.bank} ${munt} rekening`} waarde={o.account} />
        <Rij naam="Naam begunstigde" waarde={gegevens.beneficiary} />
        <Rij naam="Bedrag" waarde={o.label} kopie={o.copy} />
        <Rij naam="Omschrijving bij je betaling" waarde={gegevens.description} />
      </div>
      <p className="letter-knop border-t border-line py-3">Zet altijd {voorAnder ? "het" : "je"} bestelnummer in de omschrijving.</p>
    </div>
  );
}
