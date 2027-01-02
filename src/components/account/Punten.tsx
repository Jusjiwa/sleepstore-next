"use client";
// De drie kaarten van de pagina Punten: saldo, codes voor in de winkel en geschiedenis.
import { useEffect, useRef, useState } from "react";
import { PUNTEN } from "@/lib/checkout-regels";
import { formatSrd, srdGetal, usdCentsToSrd } from "@/lib/money";
import { FoutIcon } from "../Icons";
import { Heading } from "../Heading";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { VarkenRondje } from "../ui/Spaarvarken";
import { AccountKaart } from "./AccountKader";
import { Puntenregel } from "./Bestellingen";

const aantal = (n: number) => `${srdGetal(n)} ${n === 1 ? "punt" : "punten"}`;

export interface PuntenKaartProps {
  /** Te gebruiken punten, nooit onder nul. */
  punten: number;
  /** Nog in de 14 dagen na betaling, of van een bestelling waarvan de betaling nog niet binnen is. */
  onderweg: number;
  /** Zoveel punten staat het saldo onder nul; nieuwe punten vullen dat eerst aan. */
  tekort?: number;
  /** Heeft al eens korting gehad: "volgende" in plaats van "eerste". */
  gebruikt?: boolean;
  /** Zoveel punten wissel je in één keer in. */
  perKeer?: number;
  /** Wat je daarvoor krijgt: "SRD 195". */
  korting?: string;
  /** Maakt een code voor in de winkel. Geeft null als het gelukt is, anders een zin voor de klant. */
  onInwissel: () => Promise<string | null>;
  /** Gelukt en het venster is dicht: nu mag de focus naar de nieuwe code. */
  onKlaar?: () => void;
}

export function PuntenKaart({ punten, onderweg, tekort = 0, gebruikt = false, perKeer = PUNTEN.kosten, korting = formatSrd(usdCentsToSrd(PUNTEN.waardeCents)), onInwissel, onKlaar }: PuntenKaartProps) {
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const gelukt = useRef(false);
  useEffect(() => {
    if (open || !gelukt.current) return;
    gelukt.current = false;
    onKlaar?.();
  }, [open, onKlaar]);
  const genoeg = tekort === 0 && punten >= perKeer;
  const voortgang = tekort > 0 ? 0 : punten % perKeer;
  const nog = perKeer - voortgang + tekort;
  const regel = <span>{`${aantal(perKeer)} is ${korting} korting`}</span>;

  const wissel = async () => {
    setBezig(true);
    setFout(null);
    const mis = await onInwissel().catch(() => "Er ging iets mis. Probeer het opnieuw.");
    setBezig(false);
    setFout(mis);
    if (mis) return;
    gelukt.current = true;
    setOpen(false);
  };

  return (
    <AccountKaart kop="Je punten">
      <div className="mt-4 flex items-center gap-2 md:mt-6">
        <VarkenRondje className="size-8" />
        <p className="letter-sectie" aria-live="polite">
          {aantal(punten)}
        </p>
      </div>
      <p className="letter-tekst mt-1 text-muted">{onderweg > 0 ? `${aantal(onderweg)} onderweg` : punten < perKeer && !gebruikt && !tekort ? regel : null}</p>
      {genoeg ? (
        <>
          <p className="letter-tekst mt-4 md:mt-6">{regel}</p>
          <Knop
            soort="tweede"
            aria-haspopup="dialog"
            onClick={() => {
              setFout(null);
              setOpen(true);
            }}
            className="mt-4 max-md:w-full"
          >
            Inwisselen
          </Knop>
        </>
      ) : (
        <>
          <p className="letter-tekst mt-4 md:mt-6">
            {tekort > 0 && <span className="block text-muted">{`Nieuwe punten vullen eerst een tekort van ${aantal(tekort)} aan.`}</span>}
            {`Nog ${aantal(nog)} tot je ${gebruikt ? "volgende" : "eerste"} korting.`}
          </p>
          <div aria-hidden="true" className="mt-2 h-2 overflow-hidden rounded-full bg-sand-deep">
            <div className="h-full rounded-full bg-ink" style={{ width: `${(voortgang / perKeer) * 100}%` }} />
          </div>
        </>
      )}
      {/* LET OP: niet getekend. Inwisselen kan niet terug, dus één keer vragen. */}
      <Paneel smal open={open} onSluit={() => !bezig && setOpen(false)} label={`${aantal(perKeer)} inwisselen?`}>
        <Heading className="font-display text-2xl leading-8 -mt-12.5 mb-6 pr-12">{`${aantal(perKeer)} inwisselen?`}</Heading>
        <div className="grid gap-4">
          <p className="letter-tekst text-muted">{`Je krijgt een code voor ${korting} korting in onze winkel.`}</p>
          {fout && (
            <p role="alert" className="letter-klein flex gap-2 font-bold text-accent">
              <FoutIcon className="size-5 shrink-0" />
              {fout}
            </p>
          )}
          <Knop vol bezig={bezig} onClick={wissel}>
            Inwisselen
          </Knop>
          <Knop soort="tweede" vol disabled={bezig} onClick={() => setOpen(false)}>
            Annuleren
          </Knop>
        </div>
      </Paneel>
    </AccountKaart>
  );
}

export interface Winkelcode {
  code: string;
  /** "SRD 195 ($5)" */
  korting: string;
  /** "29 december 2027" */
  geldigTot?: string;
  staat: "open" | "gebruikt" | "verlopen";
  /** "12 december 2026" */
  gebruiktOp?: string;
}

const staatTekst = (c: Winkelcode) => (c.staat === "open" ? "Eén keer te gebruiken." : c.staat === "verlopen" ? `Verlopen${c.geldigTot ? ` op ${c.geldigTot}` : ""}.` : `Gebruikt${c.gebruiktOp ? ` op ${c.gebruiktOp}` : ""}.`);

/** nieuw: deze code is net gemaakt en krijgt de focus, zodat ook een schermlezer hem meteen voorleest. */
export function CodesKaart({ codes, nieuw }: { codes: Winkelcode[]; nieuw?: string }) {
  const net = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (nieuw) net.current?.focus();
  }, [nieuw]);
  return (
    <AccountKaart kop="Je codes">
      {codes.length === 0 ? (
        <p className="letter-tekst mt-4 text-muted">Je hebt nog geen code. Wissel punten in, dan staat je code hier.</p>
      ) : (
        <ul className="mt-4 grid gap-4 md:mt-6 md:gap-6">
          {codes.map((c) => {
            const open = c.staat === "open";
            return (
              <li key={c.code} ref={c.code === nieuw ? net : undefined} tabIndex={c.code === nieuw ? -1 : undefined} className={`scroll-mt-(--onder-kop) rounded-xl p-4 focus-visible:rounded-xl md:px-6 md:py-5 ${open ? "bg-sand" : "border border-line text-muted"}`}>
                <p className="text-2xl font-medium leading-8 md:text-[2rem] md:leading-10">{open ? c.code : <s>{c.code}</s>}</p>
                <p className="letter-tekst mt-1">{`${c.korting} korting. ${staatTekst(c)}`}</p>
                {open && (
                  <p className="letter-klein mt-1.5 text-muted">
                    {c.geldigTot && <span className="max-md:block">{`Geldig tot ${c.geldigTot}. `}</span>}
                    Laat deze code zien in de winkel.
                  </p>
                )}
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
