import type { Metadata } from "next";
import { KomLangs } from "@/components/afrekenen/keuzes";
import { Blauwblok } from "@/components/betalen/Blauwblok";
import { BetalerKop, BetalerVoet } from "@/components/betalen/BetalerKader";
import { BetalingOntvangen } from "@/components/betalen/Betaalscherm";
import { alleenDemo, Deel, OnderdelenKop, Vak } from "../delen";
import { AfrekenVoorbeeld, AnderVoorbeeld, BetaalVoorbeeld, GeannuleerdVoorbeeld, UploadVoorbeeld } from "./toestanden";

export const metadata: Metadata = { title: "Onderdelen: afrekenen en betalen", robots: { index: false, follow: false } };

const Heel = ({ id, titel, children }: { id: string; titel: string; children: React.ReactNode }) => (
  <section id={id} aria-label={titel} className="sectie">
    <p className="inhoud letter-klein text-muted">{titel}</p>
    {children}
  </section>
);

export default function Pagina() {
  alleenDemo();
  return (
    <>
      <OnderdelenKop titel="Afrekenen en betalen" />
      <Heel id="afrekenen" titel="Afrekenen zonder account">
        <AfrekenVoorbeeld />
      </Heel>
      <Heel id="ingelogd" titel="Afrekenen, ingelogd met punten">
        <AfrekenVoorbeeld ingelogd />
      </Heel>
      <Heel id="preorder" titel="Afrekenen met een pre-order">
        <AfrekenVoorbeeld preorder />
      </Heel>
      <Heel id="betalen" titel="Betaalscherm, nog geen munt gekozen">
        <BetaalVoorbeeld />
      </Heel>
      <Heel id="binnen" titel="Betaalscherm, betaalbewijs binnen en ingelogd">
        <BetaalVoorbeeld begin={{ soort: "ontvangen", naam: "schermafbeelding.jpg" }} ingelogd />
      </Heel>
      <Heel id="afgekeurd" titel="Betaalscherm, betaalbewijs afgekeurd (eigen uitwerking, niet getekend)">
        <BetaalVoorbeeld begin={{ soort: "afgekeurd", reden: "unreadable" }} />
      </Heel>
      <Heel id="ontvangen" titel="Betaling ontvangen">
        <BetalingOntvangen nummer="12345" ontvangst="ophalen" />
      </Heel>
      <Heel id="geannuleerd" titel="Bestelling vervallen (eigen uitwerking, niet getekend)">
        <GeannuleerdVoorbeeld />
      </Heel>
      <Heel id="ander" titel="Betaalpagina voor iemand anders">
        <BetalerKop />
        <AnderVoorbeeld staat="open" />
        <div className="pt-10">
          <BetalerVoet />
        </div>
      </Heel>
      <Heel id="ander-klaar" titel="Betaalpagina voor iemand anders: al betaald en vervallen">
        <AnderVoorbeeld staat="betaald" />
        <AnderVoorbeeld staat="vervallen" />
      </Heel>
      <Deel titel="Betaalbewijs, alle toestanden">
        <div className="grid items-start gap-10 md:grid-cols-2">
          <Vak naam="Leeg (probeer het uit)">
            <UploadVoorbeeld />
          </Vak>
          <Vak naam="Bezig">
            <UploadVoorbeeld begin={{ soort: "bezig", naam: "schermafbeelding.jpg", deel: 0.6 }} />
          </Vak>
          <Vak naam="Foto ontvangen">
            <UploadVoorbeeld begin={{ soort: "ontvangen", naam: "schermafbeelding.jpg" }} />
          </Vak>
          <Vak naam="Pdf ontvangen">
            <UploadVoorbeeld begin={{ soort: "ontvangen", naam: "betaling.pdf", pdf: true, voorbeeld: "#betaalbewijs" }} />
          </Vak>
          <Vak naam="Later terug op de pagina">
            <UploadVoorbeeld begin={{ soort: "ontvangen", op: "2 januari, 14:10" }} />
          </Vak>
          <Vak naam="Gecontroleerd: vervangen kan niet meer">
            <UploadVoorbeeld begin={{ soort: "ontvangen", naam: "schermafbeelding.jpg", vast: true }} />
          </Vak>
          <Vak naam="Te groot">
            <UploadVoorbeeld begin={{ soort: "fout", fout: "groot" }} />
          </Vak>
          <Vak naam="Niet te lezen">
            <UploadVoorbeeld begin={{ soort: "fout", fout: "soort" }} />
          </Vak>
          <Vak naam="Niet gelukt">
            <UploadVoorbeeld begin={{ soort: "fout", fout: "verbinding" }} />
          </Vak>
          <Vak naam="Afgekeurd: bedrag klopt niet (eigen tekst)">
            <UploadVoorbeeld begin={{ soort: "afgekeurd", reden: "amount" }} />
          </Vak>
          <Vak naam="Afgekeurd: niet ontvangen (eigen tekst)">
            <UploadVoorbeeld begin={{ soort: "afgekeurd", reden: "missing" }} />
          </Vak>
        </div>
      </Deel>
      <Deel titel="Blauwe blokken">
        <div className="grid max-w-186 gap-6">
          <KomLangs />
          <Blauwblok vet="Let op: OrthiFlex Pillow is nog niet op voorraad.">Je betaalt nu voor je hele bestelling.</Blauwblok>
        </div>
      </Deel>
    </>
  );
}
