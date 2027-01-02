"use client";
// De drie kaarten van de pagina Punten: saldo, codes voor in de winkel en geschiedenis.
import { useState } from "react";
import { usdCentsToSrd, formatSrd } from "@/lib/money";
import { metMunt } from "@/lib/view/bedrag";
import { FoutIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { Spaarvarken } from "../ui/Spaarvarken";
import { AccountKaart } from "./AccountKader";
import { Puntenregel } from "./Bestellingen";

const PER_KEER = 100; // punten
const KORTING = 500; // cent

export function PuntenKaart({ punten, onderweg, gebruikt = false, onInwissel }: { /** Te gebruiken punten; onder nul kan na een retour. */ punten: number; /** Nog in de 14 dagen na betaling. */ onderweg: number; /** Heeft al eens korting gehad: "volgende" in plaats van "eerste". */ gebruikt?: boolean; /** Maakt een code voor in de winkel. Geeft null als het gelukt is, anders een zin voor de klant. */ onInwissel: () => Promise<string | null> }) {
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const nog = PER_KEER - (Math.max(0, punten) % PER_KEER);
  const regel = <span>{`${PER_KEER} punten is ${formatSrd(usdCentsToSrd(KORTING))} korting`}</span>;

  if (punten < 0) {
    return (
      <AccountKaart kop="Je punten">
        <p className="letter-sectie mt-4">{-punten} punten onder nul</p>
        <p className="letter-tekst mt-2 text-muted">Je hebt een product teruggebracht. Nieuwe punten vullen dit eerst aan.</p>
      </AccountKaart>
    );
  }
  return (
    <AccountKaart kop="Je punten">
      <div className="mt-4 flex items-center gap-2 md:mt-6">
        <Spaarvarken klein />
        <p className="letter-sectie" aria-live="polite">
          {punten} punten
        </p>
      </div>
      <p className="letter-tekst mt-1 text-muted">{onderweg > 0 ? `${onderweg} punten onderweg` : punten < PER_KEER && !gebruikt ? regel : null}</p>
      {punten >= PER_KEER ? (
        <>
          <p className="letter-tekst mt-4 md:mt-6">{regel}</p>
          <Knop
            soort="tweede"
            bezig={bezig}
            onClick={async () => {
              setBezig(true);
              setFout(await onInwissel().catch(() => "Er ging iets mis. Probeer het opnieuw."));
              setBezig(false);
            }}
            className="mt-4 max-md:w-full"
          >
            Inwisselen
          </Knop>
        </>
      ) : (
        <>
          <p className="letter-tekst mt-4 md:mt-6">{`Nog ${nog} punten tot je ${gebruikt ? "volgende" : "eerste"} korting.`}</p>
          <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-sand-deep">
            <div className="h-full rounded-full bg-ink" style={{ width: `${punten % PER_KEER}%` }} />
          </div>
        </>
      )}
      {fout && (
        <p role="alert" className="letter-klein mt-3 flex gap-2 font-bold text-accent">
          <FoutIcon className="size-5 shrink-0" />
          {fout}
        </p>
      )}
    </AccountKaart>
  );
}

export interface Winkelcode {
  code: string;
  cents: number;
  /** "29 december 2027" */
  geldigTot: string;
  staat: "open" | "gebruikt" | "verlopen";
  /** "12 december 2026" */
  gebruiktOp?: string;
}

export function CodesKaart({ codes }: { codes: Winkelcode[] }) {
  return (
    <AccountKaart kop="Je codes">
      {codes.length === 0 ? (
        <p className="letter-tekst mt-4 text-muted">Je hebt nog geen code. Wissel punten in, dan staat je code hier.</p>
      ) : (
        <ul className="mt-4 grid gap-4 md:mt-6 md:gap-6">
          {codes.map((c) => {
            const { srd, usd } = metMunt(c.cents);
            const open = c.staat === "open";
            return (
              <li key={c.code} className={`rounded-xl p-4 md:px-6 md:py-5 ${open ? "bg-sand" : "border border-line text-muted"}`}>
                <p className="text-2xl font-medium leading-8 md:text-[2rem] md:leading-10">{open ? c.code : <s>{c.code}</s>}</p>
                <p className="letter-tekst mt-1">{`${srd} ${usd} korting. ${open ? "Eén keer te gebruiken." : c.staat === "verlopen" ? `Verlopen op ${c.geldigTot}.` : c.gebruiktOp ? `Gebruikt op ${c.gebruiktOp}.` : "Gebruikt."}`}</p>
                {open && <p className="letter-klein mt-1.5 text-muted">{`Geldig tot ${c.geldigTot}. Laat deze code zien in de winkel.`}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </AccountKaart>
  );
}

export interface PuntenMutatie {
  /** "Bestelling 12346" of "Ingewisseld voor SRD 195 korting" */
  titel: string;
  /** "29 december 2026. Je betaling is nog niet binnen." */
  regel: string;
  /** "89 punten onderweg", "147 punten erbij", "100 punten eraf" */
  punten: string;
}

export function GeschiedenisKaart({ regels }: { regels: PuntenMutatie[] }) {
  if (regels.length === 0) return null;
  return (
    <AccountKaart kop="Geschiedenis">
      <ul className="-mb-4 mt-4 md:mt-6">
        {regels.map((r, i) => (
          <li key={i} className="flex justify-between gap-x-6 gap-y-1 border-t border-line py-4 max-md:flex-col md:items-center">
            <div className="min-w-0">
              <p className="letter-knop">{r.titel}</p>
              <p className="letter-klein mt-1 text-muted">{r.regel}</p>
            </div>
            <Puntenregel>{r.punten}</Puntenregel>
          </li>
        ))}
      </ul>
    </AccountKaart>
  );
}
