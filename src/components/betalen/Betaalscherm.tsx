"use client";
// Het scherm na het bestellen, in al zijn toestanden. Alles wat de winkel bepaalt (bedragen, nummer, stand van het bewijs,
// wel of geen knop) komt binnen als prop; zie docs/contracts/betaalbewijs.md.
import { useState, type ReactNode } from "react";
import { LINKS } from "@/lib/view/links";
import type { Bedragen, Munt } from "@/lib/view/munt";
import { Besteloverzicht, type Ontvangst, type OverzichtRegel } from "../afrekenen/Besteloverzicht";
import { Heading } from "../Heading";
import { Knop, KnopLink, TekstLink } from "../ui/Knop";
import { VarkenRondje } from "../ui/Spaarvarken";
import { Bankgegevens } from "./Bankgegevens";
import { BetaalbewijsUpload, type BewijsStand } from "./BetaalbewijsUpload";
import { BetaalLink } from "./BetaalLink";
import { BetaalMeteen } from "./Blauwblok";
import { Muntkeuze } from "./Muntkeuze";

type Upload = Omit<Parameters<typeof BetaalbewijsUpload>[0], "stand">;

const Kolom = ({ children }: { children: ReactNode }) => <div className="inhoud pt-6 md:pt-10"><div className="mx-auto max-w-215">{children}</div></div>;
const Nummer = ({ nummer }: { nummer: string }) => <p className="letter-knop mt-3">Bestelnummer #{nummer}</p>;
const Stap = ({ kop, id, children }: { kop: string; id?: string; children: ReactNode }) => (
  <section id={id} className="grid scroll-mt-24 gap-4">
    <Heading className="letter-stap">{kop}</Heading>
    {children}
  </section>
);

/** Onder het betaalbewijs. Zonder account een uitnodiging, met account alleen wat er onderweg is. */
export function AccountBlok({ punten, ingelogd, onAccount }: { punten: number; ingelogd: boolean; onAccount?: () => void }) {
  if (punten <= 0) return null;
  const aantal = <b className="font-bold">{punten} punten</b>;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-sand p-4 md:flex-nowrap">
      <p className="letter-knop flex min-w-0 flex-1 basis-full items-center gap-3 font-medium! md:basis-auto">
        <VarkenRondje className="size-7" />
        {ingelogd ? <span>{aantal} onderweg, te gebruiken 14 dagen na je betaling.</span> : <span>Maak een account en krijg alsnog {aantal} voor deze bestelling</span>}
      </p>
      {!ingelogd && (
        <Knop soort="tweede" onClick={onAccount} className="bg-transparent">
          Account maken
        </Knop>
      )}
    </div>
  );
}

/** Kies een munt, dan pas staan het rekeningnummer en het bedrag er. */
function Overmaken({ bedragen, nummer, munt, onMunt, voorAnder }: { bedragen: Bedragen; nummer: string; munt: Munt | null; onMunt: (m: Munt) => void; voorAnder?: boolean }) {
  return (
    <>
      <Muntkeuze label="In welke munt betaal je?" bedragen={bedragen} gekozen={munt} onKies={onMunt} />
      {munt ? <Bankgegevens munt={munt} bedragen={bedragen} nummer={nummer} voorAnder={voorAnder} /> : <p className="letter-tekst rounded-xl bg-sand p-4 md:p-6">Tik hierboven op je munt. Daarna zie je het rekeningnummer en het bedrag dat je overmaakt.</p>}
    </>
  );
}

export function Betaalscherm({
  nummer,
  bedragen,
  beginMunt = null,
  ontvangst,
  ontvangstCents,
  kortingCents,
  regels,
  stand,
  upload,
  betaalUrl,
  punten,
  ingelogd = false,
  onAccount,
}: {
  nummer: string;
  /** Van de server: deze worden niet nagerekend. */
  bedragen: Bedragen;
  /** De munt die bij afrekenen gekozen is. */
  beginMunt?: Munt | null;
  ontvangst: Ontvangst;
  ontvangstCents: number;
  kortingCents?: number;
  regels: OverzichtRegel[];
  stand: BewijsStand;
  upload: Upload;
  /** Adres voor "Laat iemand anders betalen"; null: niet tonen. */
  betaalUrl: string | null;
  /** Spaarpunten van deze bestelling; 0: geen blok. */
  punten: number;
  ingelogd?: boolean;
  onAccount?: () => void;
}) {
  const [munt, setMunt] = useState<Munt | null>(beginMunt);
  const binnen = stand.soort === "ontvangen";
  return (
    <Kolom>
      <Heading as="h1" className="letter-sectie">
        {binnen ? "Je betaalbewijs is binnen." : "Je bestelling is ontvangen, maar nog niet betaald."}
      </Heading>
      <Nummer nummer={nummer} />
      <div className="mt-6 grid gap-10 md:mt-8">
        {/* Met een bewijs binnen valt er niets meer te betalen: geen aansporing en geen rekeningnummers. */}
        {!binnen && (
          <>
            <BetaalMeteen />
            <Stap kop="1. Maak het bedrag over">
              <Overmaken bedragen={bedragen} nummer={nummer} munt={munt} onMunt={setMunt} />
              {betaalUrl && <BetaalLink url={betaalUrl} />}
            </Stap>
          </>
        )}
        <Stap id="betaalbewijs" kop={binnen ? "Je betaalbewijs" : "2. Stuur je betaalbewijs"}>
          <BetaalbewijsUpload stand={stand} {...upload} />
          <AccountBlok punten={punten} ingelogd={ingelogd} onAccount={onAccount} />
        </Stap>
        <Stap kop={binnen ? "Wij bevestigen je bestelling" : "3. Wij bevestigen je bestelling"}>
          <p className="letter-tekst">
            {ontvangst === "ophalen"
              ? "Na ontvangst van je betaling ligt je bestelling voor je klaar in Hermitage Mall, Unit 54 (boven de DA), Paramaribo. Maandag t/m zaterdag 09:00 tot 21:00."
              : "Na ontvangst van je betaling bezorgen we je bestelling op zaterdag op het opgegeven adres in Paramaribo."}
          </p>
        </Stap>
        <Besteloverzicht regels={regels} ontvangst={ontvangst} ontvangstCents={ontvangstCents} kortingCents={kortingCents} totaal={bedragen} />
        <TekstLink href={LINKS.home} className="letter-knop mx-auto inline-flex min-h-11 items-center">
          Terug naar de homepage
        </TekstLink>
      </div>
    </Kolom>
  );
}

/** Een medewerker heeft de betaling bevestigd. */
export const BetalingOntvangen = ({ nummer, ontvangst }: { nummer: string; ontvangst: Ontvangst }) => (
  <Kolom>
    <div className="grid justify-items-center text-center">
      <Heading as="h1" className="letter-sectie">
        Je betaling is ontvangen. Bedankt!
      </Heading>
      <Nummer nummer={nummer} />
      <p className="letter-tekst mt-4 max-w-xl text-balance">
        {ontvangst === "ophalen" ? "Je bestelling ligt voor je klaar in Hermitage Mall, Unit 54 (boven de DA), Paramaribo. Maandag t/m zaterdag 09:00 tot 21:00." : "We bezorgen je bestelling op zaterdag op het opgegeven adres in Paramaribo."}
      </p>
      <KnopLink href={LINKS.home} className="mt-6">
        Naar de homepage
      </KnopLink>
    </div>
  </Kolom>
);

/**
 * Eigen uitwerking, niet getekend: de bestelling is vervallen omdat er niet op tijd is betaald. Geen rekeningnummers.
 * Terughalen kan nog even; wie al betaald had, stuurt hier alsnog het bewijs.
 */
export function Geannuleerd({ nummer, onTerughalen, terughalenKan, stand, upload }: { nummer: string; /** Geeft null als het gelukt is, anders een zin voor de klant. */ onTerughalen: () => Promise<string | null>; terughalenKan: boolean; stand: BewijsStand; upload: Upload }) {
  const [betaald, setBetaald] = useState(stand.soort !== "leeg");
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  return (
    <Kolom>
      <Heading as="h1" className="letter-sectie">
        Je bestelling is vervallen.
      </Heading>
      <Nummer nummer={nummer} />
      <p className="letter-tekst mt-4">We hebben geen betaling ontvangen. Maak niets meer over zolang je bestelling vervallen is.</p>
      <div className="mt-6 flex flex-col items-start gap-3 md:flex-row md:items-center">
        {terughalenKan && (
          <Knop
            bezig={bezig}
            onClick={async () => {
              setBezig(true);
              setFout(await onTerughalen().catch(() => "Er ging iets mis. Probeer het opnieuw."));
              setBezig(false);
            }}
            className="max-md:w-full"
          >
            Bestelling terughalen
          </Knop>
        )}
        <Knop soort="tweede" aria-expanded={betaald} onClick={() => setBetaald(!betaald)} className="max-md:w-full">
          Ik heb al betaald
        </Knop>
      </div>
      {fout && (
        <p role="alert" className="letter-knop mt-3 text-accent">
          {fout}
        </p>
      )}
      {betaald && (
        <div className="mt-10">
          <Stap kop="Stuur je betaalbewijs">
            <BetaalbewijsUpload stand={stand} {...upload} />
          </Stap>
        </div>
      )}
    </Kolom>
  );
}

/**
 * Voor iemand anders die betaalt: alleen het nummer, de bedragen en de rekening. Geen naam, adres of producten.
 * Deze pagina heeft een eigen kop (alleen het logo) en voet, zie BetalerKop en BetalerVoet.
 */
export function BetaalpaginaAnder({ nummer, staat, bedragen, stand, upload }: { nummer: string; staat: "open" | "betaald" | "vervallen"; bedragen: Bedragen; stand: BewijsStand; upload: Upload }) {
  const [munt, setMunt] = useState<Munt | null>("SRD");
  if (staat !== "open") {
    return (
      <Kolom>
        <Heading as="h1" className="letter-sectie">{`Bestelling #${nummer}`}</Heading>
        <p className="letter-tekst mt-4">{staat === "betaald" ? "Deze bestelling is al betaald. Maak niets meer over." : "Deze bestelling is vervallen. Maak niets meer over."}</p>
      </Kolom>
    );
  }
  const binnen = stand.soort === "ontvangen";
  return (
    <Kolom>
      <Heading as="h1" className="letter-sectie">{`Betaal voor bestelling #${nummer}`}</Heading>
      <div className="mt-6 grid gap-10 md:mt-8">
        {!binnen && (
          <div className="grid gap-4">
            <Overmaken bedragen={bedragen} nummer={nummer} munt={munt} onMunt={setMunt} voorAnder />
          </div>
        )}
        <Stap kop={binnen ? "Het betaalbewijs" : "Stuur het betaalbewijs"}>
          <BetaalbewijsUpload stand={stand} {...upload} />
        </Stap>
      </div>
    </Kolom>
  );
}
