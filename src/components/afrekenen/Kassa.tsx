"use client";
// Koppelt het afrekenscherm aan de mand, de winkel en POST /api/checkout. Een dubbele klik, een tweede poging en een herladen
// pagina gebruiken hetzelfde checkoutId: er komt nooit een tweede bestelling.
import { useCallback, useEffect, useRef, useState } from "react";
import { lineKey } from "@/lib/cart";
import { binnenkomst } from "@/lib/binnenkomst";
import { cart, useCart } from "@/lib/cart-store";
import type { CheckoutInfo, CheckoutRequestInput, CheckoutResponse } from "@/lib/checkout-schema";
import { trackCommerce } from "@/lib/meta-client";
import { betaaladres, tegenslag, type Tegenslag } from "@/lib/view/afrekenen";
import { LINKS } from "@/lib/view/links";
import { postJson } from "@/lib/verzoek";
import type { Recensie } from "@/lib/view/types";
import { Heading } from "../Heading";
import { useMandinfo } from "../mand/useMandinfo";
import { KnopLink } from "../ui/Knop";
import { meldBestelling } from "./aflevering";
import { Afrekenen, type Bestelling, type Invoer } from "./Afrekenen";
import { useInlogVenster } from "./useInlogVenster";

const INVOER = "ss_afrekenen_v1";
const POGING = "ss_checkout_id_v1";
const BEGONNEN = "ss_checkout_begonnen_v1";
/** De server wijst een formulier af dat sneller is verstuurd (tegen robots). Is de klant sneller, dan wachten wij. Ruim boven de grens van 3 seconden: een klok in de browser loopt soms iets te vroeg af. */
const MINSTENS_MS = 3_200;
/** Iets langer dan de server zelf mag doen (maxDuration in api/checkout, 180 seconden): eerder opgeven zegt niets over de bestelling. */
const HOOGSTENS_MS = 185_000;
const ONZEKER = "We weten niet zeker of je bestelling is aangekomen. Betaal nog niets. Druk opnieuw op de knop: je bestelling wordt nooit dubbel geplaatst.";

// sessionStorage kan dicht staan (privévenster): dan werkt alles zonder onthouden.
const lees = (sleutel: string) => {
  try {
    return sessionStorage.getItem(sleutel);
  } catch {
    return null;
  }
};
const bewaar = (sleutel: string, waarde: string | null) => {
  try {
    if (waarde === null) sessionStorage.removeItem(sleutel);
    else sessionStorage.setItem(sleutel, waarde);
  } catch {
    /* niets */
  }
};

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
export const KassaLaden = () => (
  <Lijf laden>
    <Heading as="h1" className="letter-sectie">
      Afrekenen
    </Heading>
    <p role="status" className="letter-tekst mt-6 text-muted">
      Even geduld
    </p>
  </Lijf>
);

export function Kassa({ info, ingelogd, klant, recensies }: { info: CheckoutInfo; ingelogd: boolean; klant?: Parameters<typeof Afrekenen>[0]["klant"]; recensies: Recensie[] }) {
  const { lines, ready } = useCart();
  const [klaar, setKlaar] = useState(false);
  const winkel = useMandinfo(lines, ready && !klaar);
  const { openInloggen, venster } = useInlogVenster();
  const poging = useRef("");
  const begonnen = useRef(0);
  // Het eerste bewijs telt: na het inloggen komt er een nieuw, en dan lijkt het formulier nog maar net open.
  const startToken = useRef(info.startToken);
  const gemeld = useRef("");

  const nieuwePoging = useCallback(() => {
    poging.current = crypto.randomUUID();
    bewaar(POGING, poging.current);
  }, []);

  useEffect(() => {
    begonnen.current = performance.now();
    poging.current = lees(POGING) ?? "";
    if (!/^[0-9a-f-]{36}$/.test(poging.current)) nieuwePoging();
    // Terug vanaf het betaalscherm zet de browser deze pagina soms terug zoals hij was.
    const terug = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      if (!lees(POGING)) nieuwePoging();
      setKlaar(false);
    };
    window.addEventListener("pageshow", terug);
    return () => window.removeEventListener("pageshow", terug);
  }, [nieuwePoging]);

  // InitiateCheckout: één keer per bestelling, zodra er echt iets af te rekenen valt.
  useEffect(() => {
    if (!ready || klaar || lines.length === 0 || (lees(BEGONNEN) ?? gemeld.current) === poging.current) return;
    gemeld.current = poging.current;
    bewaar(BEGONNEN, poging.current);
    trackCommerce("InitiateCheckout", lines);
  }, [ready, klaar, lines]);

  const onInvoer = useCallback((i: Invoer) => bewaar(INVOER, JSON.stringify(i)), []);

  const bestel = async (b: Bestelling): Promise<Tegenslag | null> => {
    const wacht = MINSTENS_MS - (performance.now() - begonnen.current);
    if (wacht > 0) await new Promise((k) => setTimeout(k, wacht));
    const verzoek: CheckoutRequestInput = {
      checkoutId: poging.current,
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
    for (const s of [INVOER, POGING, BEGONNEN]) bewaar(s, null);
    if (antwoord.mode === "live" && antwoord.order.orderNumber) await meldBestelling({ orderNumber: antwoord.order.orderNumber, totalCents: antwoord.order.totalCents });
    // Andere zone: altijd een volledige paginalading, zodat het adres met de sleutel nooit bij een meetscript komt.
    location.assign(adres);
    return null;
  };

  if (klaar || !ready) return <KassaLaden />;
  if (lines.length === 0) {
    return (
      <Lijf>
        <Heading as="h1" className="letter-sectie">
          Je winkelmand is leeg
        </Heading>
        <KnopLink href={LINKS.home} className="mt-6">
          Verder winkelen
        </KnopLink>
      </Lijf>
    );
  }

  const later = lines.filter((l) => winkel.info?.regels[lineKey(l)]?.nalevering);
  return (
    <>
      <Afrekenen
        regels={lines.map((l) => (later.includes(l) ? { ...l, melding: "Nog niet op voorraad. Ophalen in de winkel." } : l))}
        bezorgCents={info.deliveryCents}
        koers={info.rates}
        punten={info.points}
        ingelogd={ingelogd}
        klant={klant}
        bewaard={bewaardeInvoer()}
        onInvoer={onInvoer}
        meldingen={[
          ...(info.demo ? ["Demo: je kunt alles proberen. Er wordt geen echte bestelling geplaatst."] : []),
          ...(info.open ? [] : ["Online bestellen is nog niet mogelijk. Bestel via WhatsApp of kom langs in onze winkel."]),
          ...(winkel.prijsGewijzigd ? ["Een prijs in je winkelmand is gewijzigd. Hieronder staat het nieuwe bedrag."] : []),
        ]}
        onbekend={winkel.info ? lines.map(lineKey).filter((k) => !winkel.info?.regels[k]) : []}
        dicht={!info.open}
        recensies={recensies}
        preorder={later.length === 0 ? undefined : later.length === lines.length ? {} : { let: { vet: later.length === 1 ? `Let op: ${later[0].name} is nog niet op voorraad.` : "Let op: een deel van je bestelling is nog niet op voorraad.", tekst: "Je betaalt nu voor je hele bestelling." } }}
        onInloggen={openInloggen}
        onWijzig={cart.open}
        onNieuw={nieuwePoging}
        onBestel={bestel}
      />
      {venster}
    </>
  );
}
