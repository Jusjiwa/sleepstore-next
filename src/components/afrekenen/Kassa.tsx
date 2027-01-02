"use client";
// Koppelt het afrekenscherm aan de mand, de winkel en POST /api/checkout. Een dubbele klik, een tweede poging en een herladen
// pagina gebruiken hetzelfde checkoutId: er komt nooit een tweede bestelling.
import { useCallback, useEffect, useRef, useState } from "react";
import { lineKey } from "@/lib/cart";
import { binnenkomst } from "@/lib/binnenkomst";
import { cart, useCart } from "@/lib/cart-store";
import { alleenOphalen } from "@/lib/checkout-regels";
import type { CheckoutInfo, CheckoutRequestInput, CheckoutResponse } from "@/lib/checkout-schema";
import { trackCommerce } from "@/lib/meta-client";
import { betaaladres, tegenslag, type Tegenslag } from "@/lib/view/afrekenen";
import { LINKS } from "@/lib/view/links";
import { postJson } from "@/lib/verzoek";
import { useVooraf } from "@/lib/vooraf";
import type { Recensie } from "@/lib/view/types";
import { useVersTerug } from "../account/useVersTerug";
import { Heading } from "../Heading";
import { useMandinfo } from "../mand/useMandinfo";
import { KnopLink } from "../ui/Knop";
import { Wacht } from "../ui/Wacht";
import { meldBestelling } from "./aflevering";
import { Afrekenen, type Bestelling, type Invoer } from "./Afrekenen";
import { BEGONNEN, bewaar, INVOER, lees, nieuwePoging, pogingVoor, wisAfrekenen } from "./opslag";
import { laadInloggen, useInlogVenster } from "./useInlogVenster";

/** De server wijst een formulier af dat sneller is verstuurd (tegen robots). Is de klant sneller, dan wachten wij. Ruim boven de grens van 3 seconden: een klok in de browser loopt soms iets te vroeg af. */
const MINSTENS_MS = 3_200;
/** Iets langer dan de server zelf mag doen (maxDuration in api/checkout, 180 seconden): eerder opgeven zegt niets over de bestelling. */
const HOOGSTENS_MS = 185_000;
const ONZEKER = "We weten niet zeker of je bestelling is aangekomen. Betaal nog niets. Druk opnieuw op de knop: je bestelling wordt nooit dubbel geplaatst.";

const isTekst = (v: unknown): v is string => typeof v === "string" && v.length <= 200;
const teksten = <K extends string>(v: unknown, velden: readonly K[]) =>
  Object.fromEntries(velden.map((k) => [k, v && typeof v === "object" && isTekst((v as Record<string, unknown>)[k]) ? (v as Record<string, string>)[k] : ""])) as Record<K, string>;
/** Leest de eerder ingevulde velden terug; wat er raar uitziet telt als leeg. */
function bewaardeInvoer(): Partial<Invoer> | null {
  try {
    const d = JSON.parse(lees(INVOER) ?? "null") as Record<string, unknown> | null;
    if (!d || typeof d !== "object") return null;
    return {
      gegevens: teksten(d.gegevens, ["voornaam", "achternaam", "telefoon", "email"]),
      adres: teksten(d.adres, ["straat", "wijk"]),
      ontvangst: d.ontvangst === "bezorgen" ? "bezorgen" : "ophalen",
      munt: d.munt === "USD" || d.munt === "EUR" ? d.munt : "SRD",
      aanbiedingen: d.aanbiedingen === true,
    };
  } catch {
    return null;
  }
}

const Lijf = ({ laden = false, children }: { /** Een heel scherm hoog: dan verspringt de footer niet als het formulier komt. */ laden?: boolean; children: React.ReactNode }) => <div className={`inhoud pt-6 md:pt-10 ${laden ? "min-h-dvh" : "min-h-[70dvh]"}`}>{children}</div>;
const LegeMand = () => (
  <Lijf>
    <Heading as="h1" className="letter-sectie">
      Je winkelmand is leeg
    </Heading>
    <KnopLink href={LINKS.home} className="mt-6">
      Verder winkelen
    </KnopLink>
  </Lijf>
);
const Bezig = () => (
  <Lijf laden>
    <Heading as="h1" className="letter-sectie">
      Afrekenen
    </Heading>
    <Wacht className="mt-6" />
  </Lijf>
);
const DEMO = "Demo: je kunt alles proberen. Er wordt geen echte bestelling geplaatst.";
const niets = () => {};

/*
 * Tot de mand is gelezen staat het formulier er al, nog niet te bedienen: zo ziet de klant het meteen en niet pas na alle
 * scripts. Zou het daarna verspringen, dan staat er "Even geduld", en bij een lege mand staat dat er meteen. VOORAF in
 * app/(winkel)/afrekenen/page.tsx leest dat nog voor er iets te zien is en zet data-leeg, of anders data-in (hier is
 * ingelogd, maar de vooraf gebouwde pagina weet niet van wie) en data-bezorgen (de klant koos dat al, met adresvelden).
 */
// Staat vóór het formulier: wat eerst in de HTML staat, staat ook het eerst in beeld.
const Anders = ({ wacht }: { /** Wanneer "Even geduld" er staat. */ wacht: string }) => (
  <>
    <div className="hidden group-data-leeg/mand:block">
      <LegeMand />
    </div>
    <div className={wacht}>
      <Bezig />
    </div>
  </>
);
/** Kan het formulier er al staan voor de mand er is? Niet als het straks anders is: bestellen dicht, of de punten van deze klant onder het totaal. */
const kanVooraf = (info: CheckoutInfo) => info.open && !info.points;

/** Wat er staat tot de server heeft geantwoord. info: wat voor elke klant hetzelfde is. */
export function KassaLaden({ info, recensies }: { info: CheckoutInfo; recensies: Recensie[] }) {
  // Wie hier binnen de site naartoe gaat heeft de mand al, en dan leest VOORAF hem niet.
  const { lines, ready } = useCart();
  if (ready && lines.length === 0) return <LegeMand />;
  if (!kanVooraf(info)) return <Anders wacht="group-data-leeg/mand:hidden" />;
  return (
    <>
      <Anders wacht="hidden group-data-bezorgen/mand:block group-data-in/mand:block" />
      <div className="group-data-bezorgen/mand:hidden group-data-in/mand:hidden group-data-leeg/mand:hidden">
        <Afrekenen laden regels={lines} bezorgCents={info.deliveryCents} koers={info.rates} bewaard={ready ? bewaardeInvoer() : null} meldingen={info.demo ? [DEMO] : []} recensies={recensies} onInloggen={niets} onWijzig={niets} onBestel={async () => null} />
      </div>
    </>
  );
}

export function Kassa({ info, ingelogd, klant, recensies }: { info: CheckoutInfo; ingelogd: boolean; klant?: Parameters<typeof Afrekenen>[0]["klant"]; recensies: Recensie[] }) {
  const { lines, ready } = useCart();
  const [klaar, setKlaar] = useState(false);
  const winkel = useMandinfo(lines, ready && !klaar);
  const { openInloggen, venster } = useInlogVenster();
  useVooraf(laadInloggen, { aan: !ingelogd, ookMetMuis: true });
  const begonnen = useRef(0);
  // Het eerste bewijs telt: na het inloggen komt er een nieuw, en dan lijkt het formulier nog maar net open.
  const startToken = useRef(info.startToken);
  const gemeld = useRef(false);

  useEffect(() => {
    begonnen.current = performance.now();
    // Terug vanaf het betaalscherm zet de browser deze pagina soms terug zoals hij was.
    const terug = (e: PageTransitionEvent) => void (e.persisted && setKlaar(false));
    window.addEventListener("pageshow", terug);
    return () => window.removeEventListener("pageshow", terug);
  }, []);
  // Ingelogd staan hier gegevens uit het account.
  useVersTerug(ingelogd);

  // InitiateCheckout: één keer per bestelling, zodra er echt iets af te rekenen valt.
  useEffect(() => {
    if (!info.open || !ready || klaar || lines.length === 0 || gemeld.current || lees(BEGONNEN)) return;
    gemeld.current = true;
    bewaar(BEGONNEN, "1");
    trackCommerce("InitiateCheckout", lines);
  }, [info.open, ready, klaar, lines]);

  const onInvoer = useCallback((i: Invoer) => bewaar(INVOER, JSON.stringify(i)), []);

  const opnieuw = () => {
    gemeld.current = false;
    nieuwePoging();
  };

  const bestel = async (b: Bestelling): Promise<Tegenslag | null> => {
    const wacht = MINSTENS_MS - (performance.now() - begonnen.current);
    if (wacht > 0) await new Promise((k) => setTimeout(k, wacht));
    const verzoek: CheckoutRequestInput = {
      checkoutId: pogingVoor(lines),
      lines: lines.map((l) => ({ productId: l.productId, variationId: l.variationId, qty: l.qty, ...(l.reco ? { reco: l.reco } : {}) })),
      customer: { firstName: b.gegevens.voornaam, lastName: b.gegevens.achternaam, phone: b.gegevens.telefoon, email: b.gegevens.email },
      fulfilment: b.adres ? { method: "delivery", street: b.adres.straat, district: b.adres.wijk } : { method: "pickup" },
      expectedTotalCents: b.totaalCents,
      usePoints: b.punten,
      currency: b.munt,
      // Zelfde vaste waarde als de december site: er is geen cookiebalk (keuze van de eigenaar, 23 november 2026).
      consent: "granted",
      sourceUrl: binnenkomst(),
      website: "",
      startToken: startToken.current,
      elapsedMs: Math.max(0, Math.round(performance.now() - begonnen.current)),
      offers: b.aanbiedingen || undefined,
    };
    const stop = new AbortController();
    const klok = setTimeout(() => stop.abort(), HOOGSTENS_MS);
    let antwoord: CheckoutResponse;
    try {
      const r = await postJson("/api/checkout", verzoek, stop.signal);
      antwoord = (await r.json()) as CheckoutResponse;
      if (typeof antwoord?.ok !== "boolean") throw new Error("antwoord");
    } catch {
      // Zonder antwoord is het nooit gelukt en ook nooit mislukt: hetzelfde checkoutId zoekt het bij de volgende druk uit.
      return { soort: "geen_antwoord", tekst: navigator.onLine === false ? `Je hebt geen verbinding met internet. ${ONZEKER}` : ONZEKER };
    } finally {
      clearTimeout(klok);
    }
    if (!antwoord.ok) {
      const t = tegenslag(antwoord, lines);
      // Ook de regels zelf krijgen de prijs van nu, anders telt het overzicht niet op tot het nieuwe totaal.
      if (t.prijzen) cart.reprice(t.prijzen);
      return t;
    }
    const adres = betaaladres(antwoord.redirect);
    if (!adres) return { soort: "geen_antwoord", tekst: ONZEKER };
    setKlaar(true);
    // Eerst opruimen, dan pas melden: sluit de klant nu het tabblad, dan kan dezelfde mand niet nog een keer besteld worden.
    cart.clear();
    gemeld.current = false;
    wisAfrekenen();
    if (antwoord.mode === "live" && antwoord.order.orderNumber) await meldBestelling({ orderNumber: antwoord.order.orderNumber, totalCents: antwoord.order.totalCents });
    // Andere zone: altijd een volledige paginalading, zodat het adres met de sleutel nooit bij een meetscript komt.
    location.assign(adres);
    return null;
  };

  if (klaar) return <Bezig />; // ook als de pagina met een lege mand openging
  if (!ready && !kanVooraf(info)) return <Anders wacht="group-data-leeg/mand:hidden" />;
  if (ready && lines.length === 0) return <LegeMand />;

  const later = lines.filter((l) => winkel.info?.regels[lineKey(l)]?.nalevering);
  return (
    <>
      {!ready && <Anders wacht="hidden group-data-bezorgen/mand:block" />}
      {/* Voor en na het lezen van de mand hetzelfde onderdeel op dezelfde plek: er wordt niets opnieuw opgebouwd. */}
      <div className={ready ? undefined : "group-data-bezorgen/mand:hidden group-data-leeg/mand:hidden"}>
        <Afrekenen
          laden={!ready}
          regels={lines.map((l) => (later.includes(l) ? { ...l, melding: "Nog niet op voorraad. Ophalen in de winkel." } : l))}
          bezorgCents={info.deliveryCents}
          koers={info.rates}
          punten={info.points}
          ingelogd={ingelogd}
          klant={klant}
          bewaard={ready ? bewaardeInvoer() : null}
          onInvoer={onInvoer}
          meldingen={[
            ...(info.demo ? [DEMO] : []),
            ...(winkel.prijsGewijzigd ? ["Een prijs in je winkelmand is gewijzigd. Hieronder staat het nieuwe bedrag."] : []),
          ]}
          onbekend={winkel.info ? lines.map(lineKey).filter((k) => !winkel.info?.regels[k]) : []}
          dicht={!info.open}
          recensies={recensies}
          preorder={later.length === 0 ? undefined : alleenOphalen(lines.map((l) => later.includes(l))) ? {} : { let: { vet: later.length === 1 ? `Let op: ${later[0].name} is nog niet op voorraad.` : "Let op: een deel van je bestelling is nog niet op voorraad.", tekst: "Je betaalt nu voor je hele bestelling." } }}
          onInloggen={openInloggen}
          onWijzig={cart.open}
          onNieuw={opnieuw}
          onBestel={bestel}
        />
      </div>
      {venster}
    </>
  );
}
