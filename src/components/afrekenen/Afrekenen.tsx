"use client";
// Het hele afrekenscherm, zonder server: wat de klant kiest gaat via onBestel naar buiten. Lukt het niet, dan geeft
// onBestel een melding terug en blijft alles wat is ingevuld staan.
import { useId, useRef, useState, type FormEvent } from "react";
import { allCurrencies, usdCentsToSrd } from "@/lib/money";
import { controleer, puntenInzet, puntenKorting, veldFout, type Fouten, type Gegevens } from "@/lib/view/afrekenen";
import { punten as gespaard } from "@/lib/view/koop";
import { inMunt, type Munt } from "@/lib/view/munt";
import type { Recensie } from "@/lib/view/types";
import { RecensieScore } from "../blokken/RecensieScore";
import { Recensiekaart } from "../blokken/Recensiekaart";
import { Blauwblok } from "../betalen/Blauwblok";
import { Heading } from "../Heading";
import { FoutIcon } from "../Icons";
import { DIAL_CODES, fullPhone } from "../PhoneField";
import { Knop } from "../ui/Knop";
import { Slider } from "../ui/Slider";
import { TelefoonVeld } from "../ui/TelefoonVeld";
import { TekstVeld } from "../ui/Velden";
import { Besteloverzicht, type Ontvangst, type OverzichtRegel } from "./Besteloverzicht";
import { Betaalkeuze, Groep, KomLangs, Ontvangstkeuze, type Adres, type Betaalwijze } from "./keuzes";
import { Inlogbalk, PuntenGebruiken } from "./punten";

export interface Bestelling {
  gegevens: Gegevens;
  ontvangst: Ontvangst;
  adres: Adres | null;
  munt: Munt;
  /** Hoeveel punten eraf gaan; 0 is niet. */
  punten: number;
  aanbiedingen: boolean;
}

export function Afrekenen({
  regels,
  bezorgCents,
  ingelogd = false,
  saldo = 0,
  begin,
  recensies = [],
  preorder,
  onInloggen,
  onWijzig,
  onBestel,
}: {
  regels: OverzichtRegel[];
  /** Tarief uit de winkel; null: niet bekend, dan kan bezorgen niet. */
  bezorgCents: number | null;
  ingelogd?: boolean;
  /** Te gebruiken punten van de ingelogde klant. */
  saldo?: number;
  /** Ingevulde gegevens van de ingelogde klant; telefoon zonder landcode. */
  begin?: Partial<Gegevens>;
  recensies?: Recensie[];
  /** Zit er een pre-order bij: de melding boven de knop, vet en gewoon. */
  preorder?: { vet: string; tekst: string };
  onInloggen: () => void;
  onWijzig: () => void;
  /** Geeft null als het gelukt is (dan gaat de klant naar het betaalscherm), anders een zin voor de klant. */
  onBestel: (bestelling: Bestelling) => Promise<string | null>;
}) {
  const id = useId();
  const formulier = useRef<HTMLFormElement>(null);
  const [gegevens, setGegevens] = useState<Gegevens>({ voornaam: "", achternaam: "", telefoon: "", email: "", ...begin, ...(begin?.telefoon && { telefoon: fullPhone(DIAL_CODES[0].code, begin.telefoon) }) });
  const [ontvangst, setOntvangst] = useState<Ontvangst>("ophalen");
  const [adres, setAdres] = useState<Adres>({ straat: "", wijk: "" });
  const [betaalwijze, setBetaalwijze] = useState<Betaalwijze>("overboeken");
  const [munt, setMunt] = useState<Munt>("SRD");
  const [gebruikt, setGebruikt] = useState(false);
  const [aanbiedingen, setAanbiedingen] = useState(false);
  const [fouten, setFouten] = useState<Fouten>({});
  /** Velden die de klant heeft verlaten: pas dan komt er een groen vinkje. */
  const [klaar, setKlaar] = useState<Partial<Record<keyof Gegevens, boolean>>>({});
  const [melding, setMelding] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);

  const producten = regels.reduce((n, r) => n + r.priceCents * r.qty, 0);
  const inzet = ingelogd ? puntenInzet(saldo, producten) : 0;
  const korting = gebruikt ? puntenKorting(inzet) : 0;
  const ontvangstCents = ontvangst === "ophalen" ? 0 : (bezorgCents ?? 0);
  // Eén dollartotaal, daarna pas één keer omrekenen naar elke munt.
  const totaal = allCurrencies(producten - korting + ontvangstCents);

  const zet = (veld: keyof Gegevens) => (waarde: string) => {
    setGegevens((g) => ({ ...g, [veld]: waarde }));
    // Een fout gaat weg zodra hij is opgelost, niet pas bij de volgende poging.
    if (fouten[veld] && !veldFout[veld](waarde)) setFouten((f) => ({ ...f, [veld]: undefined }));
  };
  const veld = (naam: keyof Gegevens) => ({
    fout: fouten[naam],
    goed: !!klaar[naam] && !veldFout[naam](gegevens[naam]),
  });
  const tekstveld = (naam: keyof Gegevens) => ({
    id: `${id}${naam}`,
    value: gegevens[naam],
    onChange: (e: { target: { value: string } }) => zet(naam)(e.target.value),
    onBlur: () => setKlaar((k) => ({ ...k, [naam]: true })),
    ...veld(naam),
  });

  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    if (bezig) return;
    const nieuw = controleer(gegevens, ontvangst === "bezorgen" ? adres.straat : null);
    setFouten(nieuw);
    setKlaar({ voornaam: true, achternaam: true, telefoon: true, email: true });
    if (Object.keys(nieuw).length > 0) {
      setMelding("Controleer de gemarkeerde velden.");
      // Na het tekenen: naar het eerste veld dat nog niet goed is.
      requestAnimationFrame(() => formulier.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setMelding(null);
    setBezig(true);
    const fout = await onBestel({ gegevens, ontvangst, adres: ontvangst === "bezorgen" ? adres : null, munt, punten: gebruikt ? inzet : 0, aanbiedingen }).catch(() => "Er ging iets mis. Probeer het opnieuw.");
    setBezig(false);
    setMelding(fout);
  };

  const bedrag = inMunt(munt, totaal);
  const recensierij = recensies.length > 0 && (
    <div className="rij-kolom min-w-0 kop:mt-6">
      <Slider vorm="recensies" label="Recensies" kop={
          <div className="flex min-h-11 items-center">
            <RecensieScore klanten={false} />
          </div>
        } rijClassName="pt-3 pb-8">
        {recensies.map((r) => (
          <Recensiekaart key={r.naam} recensie={r} />
        ))}
      </Slider>
    </div>
  );

  return (
    <div className="inhoud pt-6 md:pt-10">
      <Heading as="h1" className="letter-sectie">
        Afrekenen
      </Heading>
      {betaalwijze === "overboeken" && (
        <div className="mt-6 md:mt-8">
          <Inlogbalk punten={gespaard(producten - korting)} ingelogd={ingelogd} onInloggen={onInloggen} />
        </div>
      )}
      {/* Telefoon: overzicht, formulier, recensies. Desktop: formulier links, overzicht met recensies rechts. */}
      <div className="mt-6 grid gap-10 md:mt-8 kop:grid-cols-[minmax(0,1fr)_26rem] kop:grid-rows-[auto_1fr] kop:gap-x-10 kop:gap-y-0 vol:gap-x-20">
        <div className="min-w-0 kop:col-start-2 kop:row-start-1">
          <Besteloverzicht regels={regels} ontvangst={ontvangst} ontvangstCents={ontvangstCents} kortingCents={korting} totaal={totaal} munt={munt} onWijzig={onWijzig}>
            {betaalwijze === "overboeken" && <PuntenGebruiken punten={saldo} inzet={inzet} kortingSrd={usdCentsToSrd(puntenKorting(inzet))} gebruikt={gebruikt} onWissel={setGebruikt} />}
          </Besteloverzicht>
        </div>
        <form ref={formulier} noValidate onSubmit={verstuur} className="grid min-w-0 content-start gap-10 kop:col-start-1 kop:row-span-2 kop:row-start-1">
          <Ontvangstkeuze
            gekozen={ontvangst}
            onKies={(o) => {
              setOntvangst(o);
              if (o === "bezorgen") setBetaalwijze("overboeken");
            }}
            bezorgCents={bezorgCents}
            adres={adres}
            onAdres={(a) => {
              setAdres(a);
              if (a.straat.trim()) setFouten((f) => ({ ...f, straat: undefined }));
            }}
            straatFout={fouten.straat}
          />
          <Betaalkeuze gekozen={betaalwijze} onKies={setBetaalwijze} munt={munt} onMunt={setMunt} totaal={totaal} winkel={preorder ? "weg" : ontvangst === "bezorgen" ? "bezorgen" : "kan"} />
          {betaalwijze === "winkel" ? (
            <KomLangs />
          ) : (
            <>
              <Groep kop="Je gegevens">
                <div className="grid gap-4">
                  <div className="grid items-start gap-4 md:grid-cols-2">
                    <TekstVeld label="Voornaam" autoComplete="given-name" maxLength={60} {...tekstveld("voornaam")} />
                    <TekstVeld label="Achternaam" autoComplete="family-name" maxLength={60} {...tekstveld("achternaam")} />
                  </div>
                  <div onBlur={() => setKlaar((k) => ({ ...k, telefoon: !!gegevens.telefoon }))}>
                    <TelefoonVeld id={`${id}telefoon`} beginNummer={begin?.telefoon} onWaarde={zet("telefoon")} {...veld("telefoon")} />
                  </div>
                  <TekstVeld label="E-mailadres" type="email" inputMode="email" autoComplete="email" maxLength={120} {...tekstveld("email")} />
                  <label className="letter-klein -my-3 flex min-h-11 w-fit cursor-pointer items-center gap-2">
                    <input type="checkbox" checked={aanbiedingen} onChange={(e) => setAanbiedingen(e.target.checked)} className="size-5" />
                    Stuur mij aanbiedingen per e-mail
                  </label>
                </div>
              </Groep>
              <div className="grid gap-4">
                {preorder && <Blauwblok vet={preorder.vet}>{preorder.tekst}</Blauwblok>}
                {melding && (
                  <p role="alert" className="letter-knop flex gap-2 rounded-xl px-4 py-3.5 text-accent shadow-[inset_0_0_0_2px_var(--color-accent)]">
                    <FoutIcon className="mt-0.5 size-5 shrink-0" />
                    {melding}
                  </p>
                )}
                <Knop type="submit" vol bezig={bezig} className="px-3!">
                  {preorder ? (
                    `Pre-orderen en nu ${bedrag} overboeken`
                  ) : (
                    <>
                      <span className="md:hidden">Bestellen en {bedrag} overboeken</span>
                      <span className="max-md:hidden">Bestelling plaatsen en {bedrag} overboeken</span>
                    </>
                  )}
                </Knop>
                <p className="letter-klein text-balance text-center text-muted">Na deze knop zie je direct het rekeningnummer. Boek het bedrag meteen over: pas dan is je {preorder ? "pre-order" : "bestelling"} definitief.</p>
              </div>
            </>
          )}
        </form>
        <div className="min-w-0 kop:col-start-2 kop:row-start-2">{recensierij}</div>
      </div>
    </div>
  );
}
