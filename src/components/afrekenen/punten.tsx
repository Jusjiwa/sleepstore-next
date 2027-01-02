"use client";
import { ChevronRightIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { VarkenRondje } from "../ui/Spaarvarken";

const aantalPunten = (n: number) => `${n} ${n === 1 ? "punt" : "punten"}`;

/** Bovenaan afrekenen. Zonder account een balk die het inloggen opent, ingelogd alleen een regel. */
export function Inlogbalk({ punten, ingelogd, laden = false, onInloggen }: { punten: number; ingelogd: boolean; /** De mand is nog niet gelezen: de regel staat er al, het aantal nog niet. */ laden?: boolean; onInloggen: () => void }) {
  if (ingelogd) {
    return punten > 0 || laden ? (
      <p className="letter-klein flex items-center gap-2">
        <VarkenRondje />
        <span>
          Met deze bestelling spaar je <b className="font-bold in-data-laden:invisible">{aantalPunten(punten)}</b>.
        </span>
      </p>
    ) : null;
  }
  return (
    <button type="button" aria-haspopup="dialog" onClick={onInloggen} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-sand px-3 py-1 text-left focus-visible:rounded-xl muis:bg-sand-deep">
      <VarkenRondje className="size-6 md:size-7" />
      <span className="letter-klein flex-1 md:text-knop">
        Log in en spaar <b className="font-bold in-data-laden:invisible">{aantalPunten(punten)}</b> met deze bestelling
      </span>
      <span className="letter-klein streep font-bold md:text-knop">Inloggen</span>
      <ChevronRightIcon className="ml-1 size-4" strokeWidth={2.25} />
    </button>
  );
}

/** Spaarpunten aan of uit, onder het totaal. Niets te zien zolang er te weinig punten zijn. */
export function PuntenGebruiken({ punten, inzet, korting, gebruikt, onWissel }: { /** Wat de klant heeft. */ punten: number; /** Hoeveel er in één keer af kan: 100, 200, ... 0 is te weinig. */ inzet: number; /** Korting voor die inzet: "SRD 195". */ korting: string; gebruikt: boolean; onWissel: (gebruik: boolean) => void }) {
  if (inzet <= 0) return null;
  return (
    <div className="mt-6" aria-live="polite">
      <p className="letter-knop flex items-center gap-2">
        <VarkenRondje />
        {gebruikt ? `Je gebruikt ${aantalPunten(inzet)}` : `Je hebt ${aantalPunten(punten)}`}
      </p>
      <p className="text-tekst mt-2 font-medium text-muted">{gebruikt ? `Je houdt ${aantalPunten(punten - inzet)} over.` : `Gebruik ${aantalPunten(inzet)} voor ${korting} korting.`}</p>
      {gebruikt ? (
        <button type="button" onClick={() => onWissel(false)} className="letter-klein streep min-h-11">
          Toch niet gebruiken
        </button>
      ) : (
        <Knop soort="tweede" vol onClick={() => onWissel(true)} className="mt-2">
          Punten gebruiken
        </Knop>
      )}
    </div>
  );
}
