"use client";
// Het scherm na het bestellen, in al zijn toestanden. Alles wat de winkel bepaalt (bedragen, nummer, stand van het bewijs,
// wel of geen knop) komt binnen als prop; zie docs/contracts/betaalbewijs.md.
import { useState, type ReactNode } from "react";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { PUNTEN } from "@/lib/checkout-schema";
import type { Transfer } from "@/lib/payment";
import type { BewijsStand } from "@/lib/view/bewijs";
import { LINKS } from "@/lib/view/links";
import { alsTotaal, type Bedragen, type Munt } from "@/lib/view/munt";
import { Besteloverzicht, type Ontvangst, type OverzichtRegel } from "../afrekenen/Besteloverzicht";
import { Heading } from "../Heading";
import { Knop, KnopLink, TekstLink } from "../ui/Knop";
import { VarkenRondje } from "../ui/Spaarvarken";
import { Bankgegevens } from "./Bankgegevens";
import { BetaalbewijsUpload } from "./BetaalbewijsUpload";
import { BetaalLink } from "./BetaalLink";
import { BetaalMeteen } from "./Blauwblok";
import { Muntkeuze } from "./Muntkeuze";

type Upload = Omit<Parameters<typeof BetaalbewijsUpload>[0], "stand">;

const Kolom = ({ demo, kaal, children }: { demo?: boolean; /** Pagina zonder gewone footer: dan zorgt de kolom zelf voor ruimte onderaan. */ kaal?: boolean; children: ReactNode }) => (
  <div className={`inhoud pt-6 md:pt-10 ${kaal ? "pb-10 md:pb-16" : ""}`}>
    <div className="mx-auto max-w-215">
      {demo && <p className="letter-tekst mb-6 rounded-xl bg-sand p-4">Demo: er is geen echte bestelling geplaatst. Maak niets over.</p>}
      {children}
    </div>
  </div>
);
const Nummer = ({ nummer }: { nummer: string }) => <p className="letter-knop mt-3">Bestelnummer #{nummer}</p>;
const Stap = ({ kop, id, children }: { kop: string; id?: string; children: ReactNode }) => (
  <section id={id} className="grid scroll-mt-(--onder-kop) gap-4">
    <Heading className="letter-stap">{kop}</Heading>
    {children}
  </section>
);

/** Onder het betaalbewijs. Zonder account een uitnodiging, met account alleen wat er onderweg is. */
export function AccountBlok({ punten, bijAccount, onAccount }: { punten: number; /** De bestelling hoort bij een account. */ bijAccount: boolean; onAccount?: () => void }) {
  if (punten <= 0) return null;
  const aantal = <b className="font-bold">{punten} punten</b>;
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl bg-sand p-4 md:flex-nowrap">
      <p className="letter-knop flex min-w-0 flex-1 basis-full items-center gap-3 font-medium! md:basis-auto">
        <VarkenRondje className="size-7" />
        {bijAccount ? <span>{aantal} onderweg, te gebruiken {PUNTEN.wachtDagen} dagen na je betaling.</span> : <span>Maak een account en krijg alsnog {aantal} voor deze bestelling</span>}
      </p>
      {!bijAccount && (
        <Knop soort="tweede" onClick={onAccount} className="shrink-0 bg-transparent">
          Account maken
        </Knop>
      )}
    </div>
  );
}

/** Hoe de klant zijn bestelling krijgt, na de betaling. */
const ontvangstTekst = (ontvangst: Ontvangst, betaald: boolean) =>
  ontvangst === "ophalen"
    ? `${betaald ? "Je bestelling ligt" : "Na ontvangst van je betaling ligt je bestelling"} voor je klaar in ${SITE.adres.stad}. ${SITE.hours}.`
    : `${betaald ? "We bezorgen je bestelling" : "Na ontvangst van je betaling bezorgen we je bestelling"} op zaterdag op het opgegeven adres in Paramaribo.`;
const Contact = ({ voor }: { voor: string }) => (
  <p className="letter-tekst">
    {voor} Bel{" "}
    <a href={`tel:${SITE.phone.tel}`} className="streep relative font-bold after:absolute after:-inset-x-1 after:-inset-y-3">
      {SITE.phone.display}
    </a>{" "}
    of{" "}
    <a href={whatsappHelpUrl()} className="streep relative font-bold after:absolute after:-inset-x-1 after:-inset-y-3">
      WhatsApp ons
    </a>
    .
  </p>
);

/** Kies een munt, dan pas staan het rekeningnummer en het bedrag er. */
function Overmaken({ bedragen, gegevens, munt, onMunt, voorAnder }: { bedragen: Bedragen; gegevens: Transfer; munt: Munt | null; onMunt: (m: Munt) => void; voorAnder?: boolean }) {
  return (
    <>
      <Muntkeuze label="In welke munt betaal je?" bedragen={bedragen} gekozen={munt} onKies={onMunt} />
      {munt ? <Bankgegevens munt={munt} gegevens={gegevens} voorAnder={voorAnder} /> : <p className="letter-tekst rounded-xl bg-sand p-4 text-muted md:p-6">Tik hierboven op je munt. Daarna zie je het rekeningnummer en het bedrag dat je overmaakt.</p>}
    </>
  );
}

/** Een munt zonder rekening of koers kan niet gekozen zijn. */
const kanMunt = (munt: Munt | null, gegevens: Transfer | null) => (munt && gegevens?.options.some((o) => o.currency === munt) ? munt : null);

export function Betaalscherm({
  nummer,
  bedragen,
  gegevens,
  beginMunt = null,
  ontvangst,
  ontvangstCents,
  regels,
  stand,
  upload,
  betaalPad,
  punten,
  kortingCents,
  bijAccount = false,
  onAccount,
  melding,
  demo,
}: {
  nummer: string;
  /** Van de server: deze worden niet nagerekend. */
  bedragen: Bedragen;
  /** Bankgegevens; null: er mag nu niet betaald worden. */
  gegevens: Transfer | null;
  /** De munt die bij afrekenen gekozen is. */
  beginMunt?: Munt | null;
  ontvangst: Ontvangst;
  ontvangstCents: number;
  regels: OverzichtRegel[];
  stand: BewijsStand;
  /** null: er kan niets (meer) geüpload worden. */
  upload: Upload | null;
  /** Adres voor "Laat iemand anders betalen"; null: niet tonen. */
  betaalPad: string | null;
  /** Spaarpunten van deze bestelling; 0: geen blok. */
  punten: number;
  /** Korting met spaarpunten. Zit al in de regels en het totaal. */
  kortingCents?: number;
  bijAccount?: boolean;
  onAccount?: () => void;
  /** Boven de stappen, bijvoorbeeld na het terughalen. */
  melding?: string;
  demo?: boolean;
}) {
  const [munt, setMunt] = useState<Munt | null>(kanMunt(beginMunt, gegevens));
  const binnen = stand.soort === "ontvangen";
  return (
    <Kolom demo={demo}>
      <Heading as="h1" ruim={!binnen} className={`letter-sectie ${binnen ? "" : "md:max-w-[14em]"}`}>
        {binnen ? "Je betaalbewijs is binnen." : "Je bestelling is ontvangen, maar nog niet betaald."}
      </Heading>
      <Nummer nummer={nummer} />
      <div className="mt-6 grid gap-10 md:mt-8">
        {melding && !binnen && (
          <p role="status" className="letter-tekst -mb-4 rounded-xl bg-sand p-4 md:p-6">
            {melding}
          </p>
        )}
        {/* Met een bewijs binnen: geen aansporing en geen link voor een ander. De rekening blijft staan (Paper a42M8), want soms
            betaalt iemand in delen. */}
        {!binnen && gegevens && <BetaalMeteen />}
        {gegevens && (
          <Stap kop="1. Maak het bedrag over">
            <Overmaken bedragen={bedragen} gegevens={gegevens} munt={munt} onMunt={setMunt} />
            {!binnen && betaalPad && <BetaalLink pad={betaalPad} />}
          </Stap>
        )}
        <Stap id="betaalbewijs" kop="2. Stuur je betaalbewijs">
          {upload && <BetaalbewijsUpload stand={stand} {...upload} />}
          <div className="mt-2">
            <AccountBlok punten={punten} bijAccount={bijAccount} onAccount={onAccount} />
          </div>
        </Stap>
        <Stap kop="3. Wij bevestigen je bestelling">
          <p className="letter-tekst text-muted">{ontvangstTekst(ontvangst, false)}</p>
        </Stap>
        <Besteloverzicht regels={regels} ontvangst={ontvangst} ontvangstCents={ontvangstCents} kortingCents={kortingCents} kortingVerwerkt totaal={bedragen} reken={alsTotaal(bedragen)} />
        <TekstLink href={LINKS.home} className="letter-knop mx-auto inline-flex min-h-11 items-center">
          Terug naar de homepage
        </TekstLink>
      </div>
    </Kolom>
  );
}

/** Een medewerker heeft de betaling bevestigd. */
export const BetalingOntvangen = ({ nummer, ontvangst, demo }: { nummer: string; ontvangst: Ontvangst; demo?: boolean }) => (
  <Kolom demo={demo}>
    <div className="grid justify-items-center text-center">
      {/* w-full: een gecentreerde kop heeft op de telefoon anders geen breedte (zie Heading). */}
      <Heading as="h1" className="letter-sectie w-full">
        Je betaling is ontvangen. Bedankt!
      </Heading>
      <Nummer nummer={nummer} />
      <p className="letter-tekst mt-4 max-w-xl text-balance text-muted">{ontvangstTekst(ontvangst, true)}</p>
      <KnopLink href={LINKS.home} className="mt-6">
        Naar de homepage
      </KnopLink>
    </div>
  </Kolom>
);

/** "Hotel Verenkussen, 2 kussens en Jersey Hoeslaken zijn niet meer op voorraad." */
const opTekst = (namen: string[]) => (namen.length === 0 ? "Niet alles is nog op voorraad." : `${namen.length === 1 ? namen[0] : `${namen.slice(0, -1).join("; ")} en ${namen.at(-1)}`} ${namen.length === 1 ? "is" : "zijn"} niet meer op voorraad.`);

/**
 * Eigen uitwerking, niet getekend. Vervallen: er is niet op tijd betaald, terughalen kan soms nog. Uitverkocht: nog niet betaald en
 * intussen is er iets op. In beide gevallen staan er geen rekeningnummers; wie al betaald had, stuurt hier alsnog het bewijs.
 */
export function NietTeBetalen({
  soort,
  nummer,
  op = [],
  terughalen,
  stand,
  upload,
  demo,
}: {
  soort: "vervallen" | "uitverkocht";
  nummer: string;
  /** Namen van wat er niet meer is. */
  op?: string[];
  /** null: terughalen kan niet. tot: "16 januari". doe geeft null als het gelukt is, anders een zin voor de klant. */
  terughalen: { tot: string; doe: () => Promise<string | null> } | null;
  stand: BewijsStand;
  /** null: uploaden kan niet. */
  upload: Upload | null;
  demo?: boolean;
}) {
  const binnen = stand.soort === "ontvangen";
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const betaald = open || stand.soort !== "leeg";
  const vervallen = soort === "vervallen";
  const kop = vervallen ? "Je bestelling is vervallen." : op.length === 1 ? "Een artikel uit je bestelling is uitverkocht." : "Je bestelling is niet meer compleet op voorraad.";
  return (
    <Kolom demo={demo}>
      <Heading as="h1" className="letter-sectie">
        {binnen ? "Je betaalbewijs is binnen." : kop}
      </Heading>
      <Nummer nummer={nummer} />
      {!binnen && (
        <div className="mt-4 grid gap-2">
          {(op.length > 0 || !vervallen) && <p className="letter-tekst">{opTekst(op)}</p>}
          <p className="letter-tekst">{vervallen ? "We hebben geen betaling ontvangen. Maak niets meer over zolang je bestelling vervallen is." : "Maak niets meer over."}</p>
          {(op.length > 0 || !vervallen) && <Contact voor="Wil je iets anders kiezen?" />}
          {terughalen && <p className="letter-tekst">Terughalen kan tot en met {terughalen.tot}.</p>}
        </div>
      )}
      {!binnen && (terughalen || upload) && (
        <div className="mt-6 flex flex-col items-start gap-3 md:flex-row md:items-center">
          {terughalen && (
            <Knop
              bezig={bezig}
              onClick={async () => {
                setBezig(true);
                setFout(await terughalen.doe().catch(() => "Er ging iets mis. Probeer het opnieuw."));
                setBezig(false);
              }}
              className="max-md:w-full"
            >
              Bestelling terughalen
            </Knop>
          )}
          {upload && (
            <Knop soort="tweede" aria-expanded={betaald} onClick={() => setOpen(!open)} className="max-md:w-full">
              Ik heb al betaald
            </Knop>
          )}
        </div>
      )}
      {fout && (
        <p role="alert" className="letter-knop mt-3 text-accent">
          {fout}
        </p>
      )}
      {betaald && upload && (
        <div className="mt-10">
          <Stap kop={binnen ? "Je betaalbewijs" : "Stuur je betaalbewijs"}>
            <BetaalbewijsUpload stand={stand} {...upload} />
          </Stap>
        </div>
      )}
    </Kolom>
  );
}

/** Geen (geldige) bestelling bij dit adres, of de winkel antwoordt niet. Zegt met opzet niet of de bestelling bestaat. */
export const NietGevonden = ({ storing = false, metMenu = true }: { storing?: boolean; /** Op de pagina voor de betaler staat er geen link naar de winkel. */ metMenu?: boolean }) => (
  <Kolom kaal={!metMenu}>
    <Heading as="h1" className="letter-sectie">
      We kunnen deze bestelling niet tonen.
    </Heading>
    <div className="mt-4 grid justify-items-start gap-6">
      <Contact voor={storing ? "Dit ligt aan ons. Probeer het zo opnieuw." : "De link klopt niet of is verlopen."} />
      {storing ? (
        <Knop soort="tweede" onClick={() => location.reload()}>
          Opnieuw proberen
        </Knop>
      ) : (
        metMenu && (
          <KnopLink soort="tweede" href={LINKS.home}>
            Naar de homepage
          </KnopLink>
        )
      )}
    </div>
  </Kolom>
);

/**
 * Voor iemand anders die betaalt: alleen het nummer, de bedragen en de rekening. Geen naam, adres of producten. De rekening blijft
 * staan als er een bewijs is, want soms betaalt iemand in delen. Deze pagina heeft een eigen kop en voet, zie BetalerKader.
 */
export function BetaalpaginaAnder({ nummer, staat, bedragen, gegevens, stand, upload, demo }: { nummer: string; staat: "open" | "betaald" | "vervallen" | "uitverkocht"; bedragen: Bedragen; gegevens: Transfer | null; stand: BewijsStand; upload: Upload | null; demo?: boolean }) {
  const [munt, setMunt] = useState<Munt | null>(kanMunt("SRD", gegevens) ?? kanMunt("USD", gegevens));
  const open = staat === "open" && gegevens !== null;
  return (
    <Kolom demo={demo} kaal>
      <Heading as="h1" className="letter-sectie">{open ? `Betaal voor bestelling #${nummer}` : `Bestelling #${nummer}`}</Heading>
      {!open && <p className="letter-tekst mt-4">{{ open: "Maak niets meer over.", betaald: "Deze bestelling is al betaald. Maak niets meer over.", vervallen: "Deze bestelling is vervallen. Maak niets meer over.", uitverkocht: "Deze bestelling is niet meer compleet op voorraad. Maak niets meer over." }[staat]}</p>}
      <div className="mt-6 grid gap-10 md:mt-8">
        {open && (
          <div className="grid gap-4">
            <Overmaken bedragen={bedragen} gegevens={gegevens} munt={munt} onMunt={setMunt} voorAnder />
          </div>
        )}
        {upload && staat !== "betaald" && (
          <Stap kop={open ? "Stuur het betaalbewijs" : "Al betaald? Stuur het betaalbewijs"}>
            <BetaalbewijsUpload stand={stand} {...upload} />
          </Stap>
        )}
      </div>
    </Kolom>
  );
}
