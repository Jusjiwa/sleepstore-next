"use client";
// Voorbeelden van afrekenen en betalen. Er is geen server: wachten en antwoorden zijn nagespeeld.
import { useEffect, useRef, useState } from "react";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { Afrekenen } from "@/components/afrekenen/Afrekenen";
import { BetaalbewijsUpload } from "@/components/betalen/BetaalbewijsUpload";
import { BetaalpaginaAnder, Betaalscherm, NietTeBetalen } from "@/components/betalen/Betaalscherm";
import { allCurrencies } from "@/lib/money";
import type { Transfer } from "@/lib/payment";
import type { BewijsStand } from "@/lib/view/bewijs";
import { inMunt, MUNTEN } from "@/lib/view/munt";
import { RECENSIES } from "@/lib/view/recensies";
import { MANDREGELS } from "@/lib/view/voorbeelden";

const REGELS = [MANDREGELS[0], MANDREGELS[2]];
const TOTAAL = allCurrencies(12400);
/** Zelfde vorm als de server geeft. */
const GEGEVENS: Transfer = {
  bank: SITE.bank.name,
  beneficiary: SITE.bank.beneficiary,
  description: "Bestelling 12345",
  options: MUNTEN.map((m) => ({ currency: m, account: SITE.bank.accounts[m], label: inMunt(m, TOTAAL), copy: inMunt(m, TOTAAL).replace(/\D/g, "") })),
};
const even = (ms: number) => new Promise((klaar) => setTimeout(klaar, ms));

const KLANT = { voornaam: "Voornaam", achternaam: "Achternaam", telefoon: "+597 812 3456", email: "naam@voorbeeld.sr" };

export function AfrekenVoorbeeld({ ingelogd = false, preorder = false }: { ingelogd?: boolean; preorder?: boolean }) {
  const [gezegd, setGezegd] = useState("");
  return (
    <>
      <Afrekenen
        regels={preorder ? [{ ...REGELS[0], name: "OrthiFlex Pillow", variant: "", melding: "Nog niet op voorraad. Ophalen in de winkel." }, REGELS[1]] : REGELS}
        bezorgCents={1000}
        ingelogd={ingelogd}
        punten={ingelogd ? { usable: 147, cost: 100, value: 5 } : null}
        klant={ingelogd ? KLANT : undefined}
        recensies={RECENSIES.slice(0, 6)}
        preorder={preorder ? { let: { vet: "Let op: OrthiFlex Pillow is nog niet op voorraad.", tekst: "Je betaalt nu voor je hele bestelling." } } : undefined}
        onInloggen={() => setGezegd("Inloggen geopend")}
        onWijzig={() => setGezegd("Winkelmand geopend")}
        onBestel={async (b) => {
          await even(600);
          if (b.gegevens.voornaam === "Fout") return { soort: "unavailable", tekst: "Bestellen is niet gelukt. Probeer het opnieuw." };
          setGezegd(`Demo: ${JSON.stringify({ ontvangst: b.ontvangst, munt: b.munt, punten: b.punten })}`);
          return null;
        }}
      />
      <p role="status" className="inhoud letter-klein pt-4 text-muted">
        {gezegd}
      </p>
    </>
  );
}

/** Speelt het uploaden na: een balk die loopt, daarna ontvangen. Een bestand met "mislukt" in de naam komt niet aan. */
export function useProefUpload(begin: BewijsStand = { soort: "leeg" }) {
  const [stand, setStand] = useState<BewijsStand>(begin);
  const adres = useRef<string>(undefined);
  const weg = () => {
    if (adres.current) URL.revokeObjectURL(adres.current);
  };
  useEffect(() => weg, []);
  const onBestand = async (bestand: File) => {
    for (const deel of [0.1, 0.45, 0.8]) {
      setStand({ soort: "bezig", naam: bestand.name, deel });
      await even(250);
    }
    if (bestand.name.includes("mislukt")) return setStand({ soort: "fout", fout: "verbinding" });
    weg();
    adres.current = URL.createObjectURL(bestand);
    setStand({ soort: "ontvangen", naam: bestand.name, pdf: bestand.type === "application/pdf", voorbeeld: adres.current });
  };
  return { stand, upload: { onBestand, onFout: (fout: "groot" | "soort" | "verbinding") => setStand({ soort: "fout", fout }), onVerwijder: () => setStand({ soort: "leeg" }), whatsapp: whatsappHelpUrl() } };
}

export function UploadVoorbeeld({ begin }: { begin?: BewijsStand }) {
  const { stand, upload } = useProefUpload(begin);
  return <BetaalbewijsUpload stand={stand} {...upload} />;
}

export function BetaalVoorbeeld({ begin, ingelogd }: { begin?: BewijsStand; ingelogd?: boolean }) {
  const proef = useProefUpload(begin);
  return <Betaalscherm nummer="12345" bedragen={TOTAAL} gegevens={GEGEVENS} beginMunt={begin ? "SRD" : null} ontvangst="ophalen" ontvangstCents={0} regels={REGELS} betaalPad="/betalen/voorbeeld" punten={124} bijAccount={ingelogd} onAccount={() => {}} {...proef} />;
}

export function AnderVoorbeeld({ staat }: { staat: "open" | "betaald" | "vervallen" }) {
  return <BetaalpaginaAnder nummer="12345" staat={staat} bedragen={TOTAAL} gegevens={staat === "open" ? GEGEVENS : null} {...useProefUpload()} />;
}

export function GeannuleerdVoorbeeld({ kan = true }: { kan?: boolean }) {
  return (
    <NietTeBetalen
      soort="vervallen"
      nummer="12345"
      terughalen={
        kan
          ? {
              tot: "16 januari",
              doe: async () => {
                await even(500);
                return "Dit is een demo: er is geen bestelling om terug te halen.";
              },
            }
          : null
      }
      {...useProefUpload()}
    />
  );
}
