"use client";
// De keuzes in het koopdeel. Elk onderdeel krijgt de opties kant en klaar en meldt alleen wat er gekozen is.
import Image from "next/image";
import { useId, type Ref } from "react";
import { bedragKaart, dollars, kortingTekst } from "@/lib/money";
import type { AantalGroep, BolletjesGroep, FotoGroep, LijstGroep, VakkenGroep } from "@/lib/view/koop";
import { Streep } from "../ui/Kleurbolletjes";
import { Keuzerij, Keuzevak } from "../ui/Keuzevak";
import { KeuzeVeld } from "../ui/Velden";

interface Basis<G> {
  groep: G;
  gekozen?: string;
  onKies: (naam: string) => void;
  /** Is deze optie bij de rest van de keuze uitverkocht? Kiezen kan dan nog wel: daarna staat het seintje er. */
  uitverkocht: (naam: string) => boolean;
  /** Prijs van de optie bij de rest van de keuze, in dollarcenten. */
  prijs: (naam: string) => number | null;
}

/** "4.056 · $104" */
const prijsregel = (cents: number | null, tussen = " · ") => (cents === null ? "" : `${bedragKaart(cents)}${tussen}${dollars(cents)}`);

const licht = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 225;
};

/** Effen kleuren als bolletjes van 32 met een blauwe ring om de gekozen kleur. Geen vinkje. */
export function Kleurkeuze({ groep, gekozen, onKies, uitverkocht }: Omit<Basis<BolletjesGroep>, "prijs">) {
  const naamgroep = useId(); // twee koopdelen op een pagina mogen elkaars keuze niet wissen
  return (
    <Keuzerij
      naam={groep.naam}
      className="-m-0.5 flex flex-wrap gap-0.75"
      toon={
        <span aria-live="polite">
          {groep.naam}: <span className="font-normal">{gekozen ? `${gekozen}${uitverkocht(gekozen) ? ", uitverkocht" : ""}` : ""}</span>
        </span>
      }
    >
      {groep.opties.map((k) => {
        const weg = k.uitverkocht || uitverkocht(k.naam);
        return (
          <label key={k.naam} title={k.naam} className="relative grid size-10.25 cursor-pointer place-items-center rounded-full border-[1.5px] border-transparent after:absolute after:-inset-0.5 has-checked:border-selected has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ink">
            <input type="radio" name={naamgroep} value={k.naam} checked={k.naam === gekozen} onChange={() => onKies(k.naam)} aria-label={`${k.naam}${weg ? ", uitverkocht" : ""}`} className="sr-only" />
            <span className={`relative size-8 overflow-hidden rounded-full ${licht(k.hex) ? "inset-ring inset-ring-line" : ""}`} style={{ backgroundColor: k.hex }}>
              {weg && <Streep maat={32} />}
            </span>
          </label>
        );
      })}
    </Keuzerij>
  );
}

/** Foto per kleur: vier per rij (sierkussen) of met de naam eronder (lakenset, dekbedset). */
export function Fotokeuze({ groep, gekozen, onKies, uitverkocht }: Omit<Basis<FotoGroep>, "prijs">) {
  const naamgroep = useId(); // twee koopdelen op een pagina mogen elkaars keuze niet wissen
  const naam = groep.naamOnder;
  return (
    <Keuzerij naam={groep.naam} className={`grid gap-2 ${naam ? (groep.kolommen === 2 ? "grid-cols-2" : "grid-cols-3") : "grid-cols-4"}`}>
      {groep.opties.map((o) => {
        const weg = uitverkocht(o.naam);
        return (
          <Keuzevak key={o.naam} groep={naamgroep} waarde={o.naam} gekozen={o.naam === gekozen} onKies={onKies} naam={`${o.naam}${weg ? ", uitverkocht" : ""}`} className={`flex-col items-center ${naam ? "min-h-28 gap-2 px-1 py-3" : "h-20 justify-center md:h-24"}`}>
            {o.beeld ? (
              <Image src={o.beeld.src} width={o.beeld.breedte} height={o.beeld.hoogte} alt="" sizes="96px" className={`${groep.kolommen === 2 ? "-mt-1 h-17 w-26 object-cover mix-blend-multiply" : naam ? "h-13 w-auto object-contain mix-blend-multiply" : "size-18 rounded-lg object-cover md:size-22"} ${weg ? "opacity-65" : ""}`} />
            ) : (
              <span className={naam ? "h-13" : ""} />
            )}
            {naam && <span className="text-center text-knop font-bold leading-5">{o.naam}</span>}
            {/* Zonder naam is de tegel te laag voor een regel tekst: dan dezelfde streep als bij de bolletjes. */}
            {weg && (naam ? <span className="letter-klein text-soldout">Uitverkocht</span> : <Streep maat={72} />)}
          </Keuzevak>
        );
      })}
    </Keuzerij>
  );
}

/**
 * Een, twee of vier kussens. Alleen hier staat de korting. De pil staat achter de prijs en valt eronder als hij daar niet past; dat
 * volgt uit de ruimte, niet uit een breekpunt.
 */
export function Aantalkeuze({ groep, gekozen, onKies, prijs }: Omit<Basis<AantalGroep>, "uitverkocht">) {
  const naamgroep = useId(); // twee koopdelen op een pagina mogen elkaars keuze niet wissen
  return (
    <Keuzerij naam={groep.naam} className="grid gap-4">
      {groep.opties.map((o) => {
        const cents = prijs(o.naam);
        const korting = kortingTekst(o.korting ?? 0);
        return (
          <Keuzevak key={o.naam} groep={naamgroep} waarde={o.naam} gekozen={o.naam === gekozen} onKies={onKies} className="min-h-18 items-center gap-3 py-1.5 pl-3.5 pr-2">
            <span className="grid h-15 w-24 shrink-0 place-items-center">
              {o.beeld && <Image src={o.beeld.src} width={o.beeld.breedte} height={o.beeld.hoogte} alt="" sizes="96px" className="h-15 w-24 object-cover mix-blend-multiply" />}
            </span>
            <span className="grid min-w-0 flex-1 gap-1">
              <span className="text-knop font-bold leading-5">{o.toon ?? o.naam}</span>
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="whitespace-nowrap text-knop leading-5 text-muted">{prijsregel(cents)}</span>
                {korting && <span className="letter-klein whitespace-nowrap rounded-full bg-soldout px-2 font-bold text-white">{korting}</span>}
              </span>
            </span>
            {o.aantal > 1 && (
              // De naam ernaast zegt het al.
              <span aria-hidden="true" className="letter-klein absolute left-2 top-2 grid size-6 place-items-center rounded-full bg-ink font-bold text-white">
                {o.aantal}×
              </span>
            )}
            {o.populair && <span className="letter-klein absolute -top-2.5 right-6 rounded-full bg-ink px-2 font-bold text-white">Populair</span>}
          </Keuzevak>
        );
      })}
    </Keuzerij>
  );
}

/** Vakken van 72 naast elkaar: vulling met prijs, of alleen een bedrag (gift voucher). */
export function Vakkenkeuze({ groep, gekozen, onKies, uitverkocht, prijs }: Basis<VakkenGroep>) {
  const naamgroep = useId(); // twee koopdelen op een pagina mogen elkaars keuze niet wissen
  return (
    <div className="grid gap-2">
      <Keuzerij naam={groep.naam} className="grid auto-cols-fr grid-flow-col gap-2">
        {groep.opties.map((o) => {
          const cents = prijs(o.naam);
          return (
            <Keuzevak key={o.naam} groep={naamgroep} waarde={o.naam} gekozen={o.naam === gekozen} onKies={onKies} className="h-18 flex-col items-center justify-center">
              <span className="letter-knop">{o.alleenPrijs ? cents !== null && bedragKaart(cents) : o.naam}</span>
              <span className="letter-klein">
                {uitverkocht(o.naam) ? <span className="text-soldout">Uitverkocht</span> : !o.alleenPrijs && cents !== null && `${bedragKaart(cents)} `}
                {!uitverkocht(o.naam) && cents !== null && <span className="text-muted">{dollars(cents)}</span>}
              </span>
            </Keuzevak>
          );
        })}
      </Keuzerij>
      {groep.uitleg && <p className="letter-klein text-muted">{groep.uitleg}</p>}
    </div>
  );
}

/** Maten in een lijst van het toestel zelf: "160/180 × 200 cm · 975 · $25" of "140 × 200 cm · Uitverkocht". */
export function Maatlijst({ groep, gekozen, onKies, uitverkocht, prijs, id, hulp, fout, lijst }: Basis<LijstGroep> & { id: string; hulp?: React.ReactNode; fout?: string; lijst?: Ref<HTMLSelectElement> }) {
  return (
    <KeuzeVeld
      id={id}
      label={groep.naam}
      hulp={hulp}
      fout={fout}
      ref={lijst}
      value={gekozen ?? ""}
      onChange={(e) => onKies(e.target.value)}
      leeg={`Kies je ${groep.naam.toLowerCase()}`}
      opties={groep.opties.map((o) => ({ waarde: o.naam, naam: `${o.naam} · ${uitverkocht(o.naam) ? "Uitverkocht" : prijsregel(prijs(o.naam))}` }))}
    />
  );
}
