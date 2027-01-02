"use client";
// Het hele afrekenscherm, zonder server: wat de klant kiest gaat via onBestel naar buiten (components/afrekenen/Kassa.tsx).
// Lukt het niet, dan geeft onBestel terug waarom en blijft alles wat is ingevuld staan.
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { SITE } from "@/config/site";
import { maxPoints, pointsDiscountCents, spaarpunten, type PointsOffer } from "@/lib/checkout-regels";
import { lineKey } from "@/lib/cart";
import { RATES, type Rates } from "@/lib/money";
import { controleer, straatFout, veldFout, type Fouten, type Gegevens, type Tegenslag } from "@/lib/view/afrekenen";
import { inMunt, inMunten, metKoers, type Munt } from "@/lib/view/munt";
import type { Recensie } from "@/lib/view/types";
import { RecensieScore } from "../blokken/RecensieScore";
import { Recensiekaart } from "../blokken/Recensiekaart";
import { Blauwblok } from "../betalen/Blauwblok";
import { Heading } from "../Heading";
import { FoutIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { Slider } from "../ui/Slider";
import { TelefoonVeld } from "../ui/TelefoonVeld";
import { TekstVeld } from "../ui/Velden";
import { Wacht } from "../ui/Wacht";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";
import { Besteloverzicht, type Ontvangst, type OverzichtRegel } from "./Besteloverzicht";
import { Betaalkeuze, Groep, KomLangs, Ontvangstkeuze, type Adres, type Betaalwijze } from "./keuzes";
import { Inlogbalk, PuntenGebruiken } from "./punten";

/** Wat de klant invult en kiest. Dit blijft bewaard tot de bestelling er is. */
export interface Invoer {
  /** telefoon met landcode: "+597 8123456". */
  gegevens: Gegevens;
  ontvangst: Ontvangst;
  adres: Adres;
  munt: Munt;
  aanbiedingen: boolean;
}
export interface Bestelling extends Omit<Invoer, "adres"> {
  adres: Adres | null;
  /** Hoeveel punten eraf gaan; 0 is niet. */
  punten: number;
  /** Het totaal in dollarcenten dat de klant zag toen hij op de knop drukte. */
  totaalCents: number;
}

/** Bedragen die van de mand afhangen zijn onzichtbaar zolang de mand niet is gelezen: een element erboven heeft dan data-laden. */
const NA_LADEN = "in-data-laden:invisible";

const LEEG: Invoer = { gegevens: { voornaam: "", achternaam: "", telefoon: "", email: "" }, ontvangst: "ophalen", adres: { straat: "", wijk: "" }, munt: "SRD", aanbiedingen: false };

const metLeeg = (b?: Partial<Invoer> | null): Invoer => ({ ...LEEG, ...b, gegevens: { ...LEEG.gegevens, ...b?.gegevens }, adres: { ...LEEG.adres, ...b?.adres } });

/** Vult alleen aan wat nog leeg is: wat de klant zelf typte wint van wat we al van hem weten. */
const vulAan = <T extends object>(nu: T, bekend: Partial<T> = {}): T => Object.fromEntries(Object.entries(nu).map(([k, v]) => [k, v || (bekend[k as keyof T] ?? v)])) as T;

export function Afrekenen({
  regels,
  bezorgCents,
  koers = RATES,
  ingelogd = false,
  punten = null,
  klant,
  bewaard,
  onInvoer,
  meldingen = [],
  recensies = [],
  preorder,
  onbekend = [],
  dicht = false,
  laden = false,
  onInloggen,
  onWijzig,
  onNieuw,
  onBestel,
}: {
  regels: OverzichtRegel[];
  /** Tarief uit de winkel; null: niet bekend, dan kan bezorgen niet. */
  bezorgCents: number | null;
  /** null: geen betrouwbare koers, dan staat alles in dollars. */
  koers?: Rates | null;
  ingelogd?: boolean;
  /** Spaarpunten van de ingelogde klant; null: geen of te weinig. */
  punten?: PointsOffer | null;
  /** Wat we van de ingelogde klant al weten. Telefoon met landcode, of zoals hij hem ooit schreef. */
  klant?: Partial<Gegevens> & { adres?: Adres };
  /** Eerder getypt in dit tabblad. */
  bewaard?: Partial<Invoer> | null;
  onInvoer?: (invoer: Invoer) => void;
  /** Boven het formulier, bijvoorbeeld dat dit een demo is. */
  meldingen?: string[];
  recensies?: Recensie[];
  /** Zit er een pre-order bij: de melding boven de knop, vet en gewoon. */
  /** Zonder let: alles is pre-order. Dan alleen ophalen, en het staat al bij elke regel. */
  preorder?: { let?: { vet: string; tekst: string } };
  /** Regels (lineKey) die de winkel niet meer kent; alleen te zien als bestellen daarop vastloopt. */
  onbekend?: string[];
  /** Online bestellen staat uit: wel het overzicht, geen formulier maar hoe het dan wel kan. */
  dicht?: boolean;
  /** De mand en de eerder getypte velden zijn nog niet gelezen: alles staat er al, maar is nog niet te bedienen en de bedragen komen nog. */
  laden?: boolean;
  onInloggen: () => void;
  onWijzig: () => void;
  /** Na "deze bestelling is al geplaatst": toch nog een nieuwe bestelling. */
  onNieuw?: () => void;
  /** Geeft null als het gelukt is (dan gaat de klant naar het betaalscherm), anders waarom niet. */
  onBestel: (bestelling: Bestelling) => Promise<Tegenslag | null>;
}) {
  const id = useId();
  const formulier = useRef<HTMLFormElement>(null);
  const naarFout = useRef(false);
  const onderweg = useRef(false);
  const metKlant = (i: Invoer): Invoer => ({ ...i, gegevens: vulAan(i.gegevens, klant), adres: vulAan(i.adres, klant?.adres) });
  /** Alleen wat de klant zelf typte en koos: dit gaat naar onInvoer. Wat de winkel al van hem wist blijft in het geheugen. */
  const [getypt, setGetypt] = useState<Invoer>(() => metLeeg(bewaard));
  const [invoer, setInvoer] = useState<Invoer>(() => metKlant(getypt));
  // Logt de klant hier in, dan vullen we zijn lege velden in. Het telefoonveld begint dan opnieuw met dat nummer.
  const [bekend, setBekend] = useState(klant);
  const [telefoonVersie, setTelefoonVersie] = useState(0);
  if (klant !== bekend) {
    setBekend(klant);
    if (klant) {
      if (!invoer.gegevens.telefoon && klant.telefoon) setTelefoonVersie((v) => v + 1);
      setInvoer(metKlant);
    }
  }
  // Het formulier stond er al voor de browser de eerder getypte velden kon lezen: dan komen ze er nu in.
  const [gelezen, setGelezen] = useState(!laden);
  if (!laden && !gelezen) {
    setGelezen(true);
    if (bewaard) {
      setGetypt(metLeeg(bewaard));
      setInvoer(metKlant(metLeeg(bewaard)));
      setTelefoonVersie((v) => v + 1);
    }
  }
  const [betaalwijze, setBetaalwijze] = useState<Betaalwijze>("overboeken");
  const [gebruikt, setGebruikt] = useState(false);
  /** Wat de server het laatst aan punten toestond; lager dan we zelf dachten. */
  const [puntenTot, setPuntenTot] = useState(Infinity);
  const [fouten, setFouten] = useState<Fouten>({});
  /** Velden die de klant heeft verlaten: pas dan komt er een groen vinkje. */
  const [klaar, setKlaar] = useState<Partial<Record<keyof Fouten, boolean>>>({});
  const [tegen, setTegen] = useState<(Tegenslag & { bij: string }) | null>(null);
  const [bezig, setBezig] = useState(false);

  useEffect(() => {
    if (!laden) onInvoer?.(getypt);
  }, [getypt, laden, onInvoer]);

  const { gegevens, adres, aanbiedingen } = invoer;
  const reken = metKoers(koers);
  const munt = koers ? invoer.munt : "USD";
  const alleenPreorder = !!preorder && !preorder.let;
  const ontvangst = bezorgCents === null || alleenPreorder ? "ophalen" : invoer.ontvangst;
  const regelsom = regels.reduce((n, r) => n + r.priceCents * r.qty, 0);
  const inzet = ingelogd && punten ? Math.min(maxPoints(punten, regelsom), puntenTot) : 0;
  const puntenAan = gebruikt && inzet > 0;
  const korting = puntenAan && punten ? pointsDiscountCents(punten, inzet) : 0;
  // Noemt de winkel een ander totaal, dan geldt dat tot de klant iets wijzigt aan wat hij bestelt.
  const inhoudVan = (r: OverzichtRegel[], punten: number) => JSON.stringify([r.map((x) => [lineKey(x), x.qty, x.priceCents]), ontvangst, punten]);
  const inhoud = inhoudVan(regels, puntenAan ? inzet : 0);
  const tarief = ontvangst === "ophalen" ? 0 : (bezorgCents ?? 0);
  const berekend = regelsom - korting + tarief;
  const nieuw = tegen?.totaalCents !== undefined && tegen.bij === inhoud ? tegen : null;
  const totaalCents = nieuw?.totaalCents ?? berekend;
  // Kennen we de prijs van elke regel, dan zit een verschil in de bezorgkosten; anders in de producten.
  const ontvangstCents = nieuw?.prijzen ? totaalCents - regelsom + korting : tarief;
  const producten = totaalCents - ontvangstCents + korting;
  // Eén dollartotaal, daarna pas één keer omrekenen naar elke munt.
  const totaal = inMunten(totaalCents, koers);

  const pas = (hoe: (i: Invoer) => Invoer) => {
    setInvoer(hoe);
    setGetypt(hoe);
  };
  const wijzig = (deel: Partial<Invoer>) => pas((i) => ({ ...i, ...deel }));
  const zet = (veld: keyof Gegevens) => (waarde: string) => {
    pas((i) => ({ ...i, gegevens: { ...i.gegevens, [veld]: waarde } }));
    // Een fout gaat weg zodra hij is opgelost, niet pas bij de volgende poging.
    if (fouten[veld] && !veldFout[veld](waarde)) setFouten((f) => ({ ...f, [veld]: undefined }));
  };
  const veld = (naam: keyof Gegevens) => ({
    fout: fouten[naam],
    goed: !!klaar[naam] && !veldFout[naam](gegevens[naam]),
  });
  const verlaten = (naam: keyof Fouten) => setKlaar((k) => ({ ...k, [naam]: true }));
  const tekstveld = (naam: keyof Gegevens) => ({
    id: `${id}${naam}`,
    name: naam,
    value: gegevens[naam],
    onChange: (e: { target: { value: string } }) => zet(naam)(e.target.value),
    onBlur: () => verlaten(naam),
    ...veld(naam),
  });
  const toonFouten = (nieuw: Fouten) => {
    setFouten(nieuw);
    setKlaar({ voornaam: true, achternaam: true, telefoon: true, email: true, straat: true });
    naarFout.current = true;
  };
  // Pas als de fouten echt in beeld staan: naar het eerste veld dat nog niet goed is.
  useEffect(() => {
    const eerste = naarFout.current && formulier.current?.querySelector<HTMLElement>("[aria-invalid=true]");
    if (!eerste) return;
    naarFout.current = false;
    eerste.focus();
  }, [fouten]);

  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    // De ref telt meteen, ook bij twee klikken vóór de volgende weergave.
    if (onderweg.current || betaalwijze === "winkel") return;
    const mis = controleer(gegevens, ontvangst === "bezorgen" ? adres.straat : null);
    if (Object.keys(mis).length > 0) {
      setTegen({ soort: "validation", tekst: "Controleer de gemarkeerde velden.", bij: inhoud, ...(nieuw && { totaalCents: nieuw.totaalCents, prijzen: nieuw.prijzen }) });
      return toonFouten(mis);
    }
    setFouten({});
    naarFout.current = false;
    onderweg.current = true;
    setBezig(true);
    const uit = await onBestel({ ...invoer, munt, ontvangst, adres: ontvangst === "bezorgen" ? adres : null, punten: puntenAan ? inzet : 0, totaalCents }).catch(
      (): Tegenslag => ({ soort: "geen_antwoord", tekst: "Er ging iets mis. Probeer het opnieuw." }),
    );
    onderweg.current = false;
    setBezig(false);
    if (!uit) return setTegen(null);
    if (uit.punten !== undefined) {
      // De keuze gaat naar wat nu wel kan. Bestellen doet de klant zelf opnieuw.
      setPuntenTot(uit.punten);
      setGebruikt(uit.punten > 0);
    }
    const bij = inhoudVan(regels.map((r) => ({ ...r, priceCents: uit.prijzen?.[lineKey(r)] ?? r.priceCents })), uit.punten ?? (puntenAan ? inzet : 0));
    // Is het gewijzigde bedrag zelf weer achterhaald of ging er daarna iets anders mis, dan blijft het laatste bedrag van de winkel staan.
    setTegen({ ...uit, bij, ...(uit.totaalCents === undefined && nieuw ? { totaalCents, prijzen: nieuw.prijzen } : {}) });
    if (uit.velden) toonFouten(uit.velden);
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
  const nummer = /^(\+\d+) (.*)$/.exec(gegevens.telefoon);

  return (
    <div className="inhoud pt-6 md:pt-10">
      <Heading as="h1" className="letter-sectie">
        Afrekenen
      </Heading>
      {laden && <Wacht stil className="mt-6" />}
      <div inert={laden} data-laden={laden && regels.length === 0 ? "" : undefined} className={laden ? "alleen-met-scripts" : undefined}>
        {meldingen.map((m) => (
          <p key={m} className="letter-tekst mt-6 rounded-xl bg-sand p-4">
            {m}
          </p>
        ))}
        {betaalwijze === "overboeken" && !dicht && (
          <div className="mt-6 md:mt-8">
            <Inlogbalk punten={spaarpunten(producten - korting)} ingelogd={ingelogd} laden={laden} onInloggen={onInloggen} />
          </div>
        )}
        {/* Telefoon: overzicht, formulier, recensies. Desktop: formulier links, overzicht met recensies rechts. */}
        <div className="mt-6 grid gap-10 md:mt-8 kop:grid-cols-[minmax(0,1fr)_26rem] kop:grid-rows-[auto_1fr] kop:gap-x-10 kop:gap-y-0 vol:gap-x-20">
          {dicht && (
            <div className="letter-tekst grid content-start justify-items-start gap-4 rounded-xl bg-sand p-4 md:p-6 kop:col-start-1 kop:row-start-1">
              <p>Online bestellen is nog niet mogelijk. Bestel via WhatsApp of kom langs in onze winkel.</p>
              <WhatsAppKnop />
              <a href={`tel:${SITE.phone.tel}`} className="letter-knop streep inline-flex min-h-11 items-center">
                Bel {SITE.phone.display}
              </a>
            </div>
          )}
          <div className="min-w-0 kop:col-start-2 kop:row-start-1">
            <Besteloverzicht
              regels={regels.map((r) => {
                if (!tegen?.mand || tegen.bij !== inhoud) return r;
                if (tegen.regel === lineKey(r)) return { ...r, fout: "Niet (genoeg) op voorraad." };
                return !tegen.regel && onbekend.includes(lineKey(r)) ? { ...r, fout: "Niet meer te bestellen." } : r;
              })}
              ontvangst={ontvangst}
              ontvangstCents={ontvangstCents}
              productenCents={producten}
              kortingCents={korting}
              totaal={totaal}
              munt={munt}
              reken={reken}
              laden={laden && regels.length === 0}
              onWijzig={onWijzig}
            >
              {betaalwijze === "overboeken" && punten && !dicht && <PuntenGebruiken punten={punten.usable} inzet={inzet} korting={reken(pointsDiscountCents(punten, inzet)).srd} gebruikt={puntenAan} onWissel={setGebruikt} />}
            </Besteloverzicht>
          </div>
          {!dicht && (
            <form ref={formulier} data-hj-suppress="" noValidate onSubmit={verstuur} className="grid min-w-0 content-start gap-10 kop:col-start-1 kop:row-span-2 kop:row-start-1">
              <Ontvangstkeuze
                gekozen={ontvangst}
                onKies={(o) => {
                  wijzig({ ontvangst: o });
                  if (o === "bezorgen") setBetaalwijze("overboeken");
                }}
                bezorgCents={bezorgCents}
                alleenPreorder={alleenPreorder}
                reken={reken}
                adres={adres}
                onAdres={(a) => {
                  const veld = a.straat === adres.straat ? "wijk" : "straat";
                  pas((i) => ({ ...i, adres: { ...i.adres, [veld]: a[veld] } }));
                  if (!straatFout(a.straat)) setFouten((f) => ({ ...f, straat: undefined }));
                }}
                onVerlaat={() => verlaten("straat")}
                straatFout={fouten.straat}
                straatGoed={!!klaar.straat && !straatFout(adres.straat)}
              />
              <Betaalkeuze gekozen={betaalwijze} onKies={setBetaalwijze} munt={munt} onMunt={(m) => wijzig({ munt: m })} totaal={totaal} winkel={preorder ? "weg" : ontvangst === "bezorgen" ? "bezorgen" : "kan"} />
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
                      <div onBlur={() => gegevens.telefoon && verlaten("telefoon")}>
                        <TelefoonVeld key={telefoonVersie} id={`${id}telefoon`} beginCode={nummer?.[1]} beginNummer={nummer?.[2] ?? gegevens.telefoon} onWaarde={zet("telefoon")} {...veld("telefoon")} />
                      </div>
                      <TekstVeld label="E-mailadres" type="email" inputMode="email" autoComplete="email" maxLength={120} {...tekstveld("email")} />
                      <label className="letter-klein -my-3 flex min-h-11 w-fit cursor-pointer items-center gap-2">
                        <input type="checkbox" checked={aanbiedingen} onChange={(e) => wijzig({ aanbiedingen: e.target.checked })} className="size-5" />
                        Stuur mij aanbiedingen per e-mail
                      </label>
                    </div>
                  </Groep>
                  <div className="grid gap-4">
                    {preorder?.let && <Blauwblok vet={preorder.let.vet}>{preorder.let.tekst}{ontvangst === "ophalen" && " De andere artikelen liggen direct na je betaling klaar."}</Blauwblok>}
                    {tegen && (
                      <div role="alert" className="letter-knop flex gap-2 rounded-xl px-4 py-3.5 text-accent shadow-[inset_0_0_0_2px_var(--color-accent)]">
                        <FoutIcon className="mt-0.5 size-5 shrink-0" />
                        <div className="min-w-0">
                          <p>{tegen.tekst}</p>
                          {tegen.totaalCents !== undefined && tegen.bij === inhoud && <p>Nieuw totaal: {bedrag}.</p>}
                          {tegen.mand && (
                            <button type="button" onClick={onWijzig} className="streep -mb-2 min-h-11 text-ink">
                              Winkelmand wijzigen
                            </button>
                          )}
                          {tegen.bestelling && (
                            <p className="-mb-2 flex flex-wrap gap-x-6 text-ink">
                              {/* Geen link: in het adres staat de sleutel van de bestelling, en op deze pagina draaien meetscripts mee. */}
                              <button type="button" onClick={() => location.assign(tegen.bestelling!)} className="streep min-h-11">
                                Bekijk je bestelling
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setTegen(null);
                                  onNieuw?.();
                                }}
                                className="streep min-h-11"
                              >
                                Nieuwe bestelling plaatsen
                              </button>
                            </p>
                          )}
                        </div>
                      </div>
                    )}
                    <Knop type="submit" vol bezig={bezig} className="px-3!">
                      {preorder ? (
                        `Pre-orderen en nu ${bedrag} overboeken`
                      ) : (
                        <>
                          <span className="md:hidden">
                            Bestellen en <span className={NA_LADEN}>{bedrag}</span> overboeken
                          </span>
                          <span className="max-md:hidden">
                            Bestelling plaatsen en <span className={NA_LADEN}>{bedrag}</span> overboeken
                          </span>
                        </>
                      )}
                    </Knop>
                    <p role="status" className="letter-klein min-h-[3lh] text-balance text-center text-muted md:min-h-[2lh]">
                      {bezig ? "Je bestelling wordt verwerkt. Dit kan even duren, sluit deze pagina niet." : `Na deze knop zie je direct het rekeningnummer. Boek het bedrag meteen over: pas dan is je ${preorder ? "pre-order" : "bestelling"} definitief.`}
                    </p>
                  </div>
                </>
              )}
            </form>
          )}
          <div className="min-w-0 kop:col-start-2 kop:row-start-2">{recensierij}</div>
        </div>
      </div>
    </div>
  );
}
