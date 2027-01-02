"use client";
// De keuzeblokken bij afrekenen: ontvangst en betaalwijze. Geen zichtbaar rondje; gekozen is een blauwe rand met een vinkje
// (besluit eigenaar). Eronder zit een gewone radio.
import { useId, type ReactNode } from "react";
import { bedragDelen } from "@/lib/money";
import type { Bedragen, Munt, Reken } from "@/lib/view/munt";
import { Muntkeuze } from "../betalen/Muntkeuze";
import { Heading } from "../Heading";
import { CheckIcon } from "../Icons";
import { TekstVeld } from "../ui/Velden";
import type { Ontvangst } from "./Besteloverzicht";

/** Een groep met een kop en blokken eronder. */
export const Groep = ({ kop, children }: { kop: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="w-full pb-4">
      <Heading className="letter-stap">{kop}</Heading>
    </legend>
    <div className="grid gap-3">{children}</div>
  </fieldset>
);

function Keuzekaart({ groep, gekozen, onKies, uit = false, titel, tekst, rechts, tekstBreed = false, children }: { groep: string; gekozen: boolean; onKies: () => void; uit?: boolean; titel: string; tekst: string; rechts?: ReactNode; /** De tekst loopt door onder wat er rechts staat. */ tekstBreed?: boolean; children?: ReactNode }) {
  return (
    <div className={`keuzevak flex-col ${uit ? "cursor-not-allowed opacity-50" : ""}`}>
      <label className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 px-4 pt-4.5 md:px-4.5 ${children ? "pb-4" : "pb-4.5"} ${uit ? "cursor-not-allowed" : "cursor-pointer"}`}>
        <input type="radio" name={groep} checked={gekozen} disabled={uit} onChange={onKies} className="sr-only" />
        <span className="letter-knop">{titel}</span>
        {rechts && <span className={`letter-knop text-right ${tekstBreed ? "" : "row-span-2"}`}>{rechts}</span>}
        <span className={`letter-klein mt-1 text-muted ${tekstBreed ? "col-span-2" : "col-start-1"}`}>{tekst}</span>
      </label>
      {children && <div className="px-4 pb-4.5 md:px-4.5">{children}</div>}
      {gekozen && (
        <span aria-hidden="true" className="absolute -right-3 -top-3 z-1 grid size-7 place-items-center rounded-full border-2 border-paper bg-selected text-white">
          <CheckIcon className="size-4" />
        </span>
      )}
    </div>
  );
}

export interface Adres {
  straat: string;
  wijk: string;
}

/** Ophalen of bezorgen; de adresvelden staan er alleen bij bezorgen. */
export function Ontvangstkeuze({ gekozen, onKies, bezorgCents, adres, onAdres, onVerlaat, straatFout, straatGoed, alleenPreorder = false, reken = bedragDelen }: { gekozen: Ontvangst; onKies: (o: Ontvangst) => void; /** Tarief uit de winkel. null: niet bekend, dan kan bezorgen niet. */ bezorgCents: number | null; adres: Adres; onAdres: (a: Adres) => void; /** De klant ging uit het veld voor de straat. */ onVerlaat?: () => void; straatFout?: string; straatGoed?: boolean; /** Alles moet nog binnenkomen: dan is er niets om op zaterdag te bezorgen. */ alleenPreorder?: boolean; reken?: Reken }) {
  const groep = useId();
  const tarief = bezorgCents === null || alleenPreorder ? null : reken(bezorgCents);
  return (
    <Groep kop="Hoe wil je je bestelling ontvangen?">
      <Keuzekaart groep={groep} gekozen={gekozen === "ophalen"} onKies={() => onKies("ophalen")} titel="Ophalen in de winkel" tekst="Hermitage Mall, Unit 54 (boven de DA), Paramaribo. Ma t/m za, 09:00 tot 21:00." rechts="Gratis" />
      <Keuzekaart
        groep={groep}
        gekozen={gekozen === "bezorgen"}
        onKies={() => onKies("bezorgen")}
        uit={tarief === null}
        titel="Bezorging op zaterdag"
        tekst={alleenPreorder ? "Een pre-order bezorgen we niet: je haalt hem op in de winkel zodra hij binnen is." : "Alleen binnen Paramaribo."}
        rechts={
          tarief && (
            <>
              {tarief.srd} <span className="max-md:letter-klein max-md:block max-md:text-muted">{tarief.usd}</span>
            </>
          )
        }
      />
      {gekozen === "bezorgen" && (
        <div className="grid gap-4 pt-1">
          <TekstVeld id={`${groep}straat`} label="Straat en huisnummer" autoComplete="address-line1" maxLength={120} goed={straatGoed} value={adres.straat} onChange={(e) => onAdres({ ...adres, straat: e.target.value })} onBlur={onVerlaat} fout={straatFout} />
          <TekstVeld id={`${groep}wijk`} label="Wijk of herkenningspunt (optioneel)" autoComplete="address-line2" maxLength={120} value={adres.wijk} onChange={(e) => onAdres({ ...adres, wijk: e.target.value })} />
          <p className="letter-klein text-muted">Plaats: Paramaribo, Suriname. We controleren je adres en nemen contact op als het buiten ons bezorggebied valt.</p>
        </div>
      )}
    </Groep>
  );
}

export type Betaalwijze = "overboeken" | "winkel";

/** Overboeken met de munt erbij, of gewoon langskomen. */
export function Betaalkeuze({ gekozen, onKies, munt, onMunt, totaal, winkel = "kan" }: { gekozen: Betaalwijze; onKies: (b: Betaalwijze) => void; munt: Munt; onMunt: (m: Munt) => void; totaal: Bedragen; /** bezorgen: wel te zien maar niet te kiezen. weg: niet tonen (pre-order). */ winkel?: "kan" | "bezorgen" | "weg" }) {
  const groep = useId();
  return (
    <Groep kop="Hoe wil je betalen?">
      <Keuzekaart groep={groep} gekozen={gekozen === "overboeken"} onKies={() => onKies("overboeken")} titel="Online overboeken" tekst="Bestel nu en maak het bedrag meteen over." tekstBreed rechts={<span className="letter-klein block rounded-full bg-ink px-2.5 py-0.5 font-bold text-white">Aanbevolen</span>}>
        {gekozen === "overboeken" && <Muntkeuze label="In welke munt maak je over?" bedragen={totaal} gekozen={munt} onKies={onMunt} />}
      </Keuzekaart>
      {winkel !== "weg" && <Keuzekaart groep={groep} gekozen={gekozen === "winkel"} onKies={() => onKies("winkel")} uit={winkel === "bezorgen"} titel="Betalen in de winkel" tekst={winkel === "bezorgen" ? "Kan niet bij bezorgen." : "Zonder bestelling: je komt gewoon langs."} />}
    </Groep>
  );
}

/** Wie in de winkel betaalt, bestelt niet online: in plaats van het formulier staat dit er. */
export const KomLangs = () => (
  <div className="rounded-xl bg-selected-tint p-4 md:p-6">
    <Heading className="letter-stap">Kom langs in de winkel</Heading>
    <p className="letter-tekst mt-2 text-wrap">
      Hermitage Mall, Unit 54 (boven de DA), Paramaribo.
      <br />
      Maandag t/m zaterdag 09:00 tot 21:00.
    </p>
    <p className="letter-knop mt-2">Je hoeft niet te bestellen, maar we houden niets voor je achter: op is op.</p>
  </div>
);
