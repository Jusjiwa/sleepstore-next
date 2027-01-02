"use client";
import { useEffect, useRef, useState } from "react";
import { SITE } from "@/config/site";
import { inMunt, teKopieren, type Bedragen, type Munt } from "@/lib/view/munt";
import { Heading } from "../Heading";
import { CheckIcon, CopyIcon } from "../Icons";

/** Zet tekst op het klembord en zegt 2,5 seconden of dat gelukt is. */
export function useKopieer(): ["rust" | "gelukt" | "mislukt", (tekst: string) => Promise<void>] {
  const [stand, setStand] = useState<"rust" | "gelukt" | "mislukt">("rust");
  const klok = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(klok.current), []);
  const kopieer = async (tekst: string) => {
    try {
      await navigator.clipboard.writeText(tekst);
      setStand("gelukt");
    } catch {
      setStand("mislukt");
    }
    clearTimeout(klok.current);
    klok.current = setTimeout(() => setStand("rust"), 2500);
  };
  return [stand, kopieer];
}

function Rij({ naam, waarde, kopie = waarde }: { naam: string; waarde: string; kopie?: string }) {
  const [stand, kopieer] = useKopieer();
  return (
    <div className="flex items-center gap-3 border-t border-line py-3">
      <p className="min-w-0 flex-1">
        <span className="letter-klein block text-muted">{naam}</span>
        <span className="block break-words text-titel-t font-bold tabular-nums md:text-titel">{waarde}</span>
      </p>
      <button type="button" onClick={() => kopieer(kopie)} aria-label={`Kopieer ${naam}`} className="knop shrink-0 border border-ink px-4! muis:bg-sand">
        {stand === "gelukt" ? <CheckIcon className="size-4" /> : <CopyIcon className="size-4" />}
        <span aria-live="polite">{{ rust: "Kopieer", gelukt: "Gekopieerd", mislukt: "Lukt niet" }[stand]}</span>
      </button>
    </div>
  );
}

/** Rekening, naam, bedrag en omschrijving voor één munt, elk met een knop om te kopiëren. Alleen tonen zolang er betaald mag worden. */
export function Bankgegevens({ munt, bedragen, nummer, voorAnder = false }: { munt: Munt; bedragen: Bedragen; /** Bestelnummer zoals de klant het ziet, zonder hekje. */ nummer: string; /** Op de pagina voor iemand anders die betaalt. */ voorAnder?: boolean }) {
  const { bank } = SITE;
  return (
    <div className="rounded-xl border border-line px-4 py-2 md:px-6">
      <Heading as="h3" className="letter-titel py-3">{`Betalen in ${munt} bij ${bank.name}`}</Heading>
      {/* Een andere munt is een ander vak: zo blijft "Gekopieerd" niet bij het vorige nummer staan. */}
      <div key={munt}>
        <Rij naam={`${bank.name} ${munt} rekening`} waarde={bank.accounts[munt]} />
        <Rij naam="Naam begunstigde" waarde={bank.beneficiary} />
        <Rij naam="Bedrag" waarde={inMunt(munt, bedragen)} kopie={teKopieren(munt, bedragen)} />
        <Rij naam="Omschrijving bij je betaling" waarde={`Bestelling ${nummer}`} />
      </div>
      <p className="letter-knop border-t border-line py-3">Zet altijd {voorAnder ? "het" : "je"} bestelnummer in de omschrijving.</p>
    </div>
  );
}
