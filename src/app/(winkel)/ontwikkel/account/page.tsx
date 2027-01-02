import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccountKader } from "@/components/account/AccountKader";
import { Bestelkaart, GeenBestellingen, type AccountBestelling } from "@/components/account/Bestellingen";
import { CodesKaart, GeschiedenisKaart, PuntenKaart } from "@/components/account/Punten";
import { productbeeld } from "@/lib/view/beelden";
import { alleenDemo, Deel, OnderdelenKop, Vak } from "../delen";
import { GegevensVoorbeeld, InlogPaginaVoorbeeld, InlogVensterVoorbeeld, PuntenVoorbeeld } from "./toestanden";

export const metadata: Metadata = { title: "Onderdelen: Mijn account", robots: { index: false, follow: false } };

async function niets() {
  "use server";
}

const KLANT = { voornaam: "Anita", achternaam: "Voorbeeld", telefoon: "+597 812 3456", bevestigd: true, email: "anita@voorbeeld.sr" };
const OPEN: AccountBestelling = { nummer: "12346", datum: "29 december 2026", bron: "online", staat: "open", producten: [{ naam: "Cooling Dekbed", variant: "240 × 220 cm", foto: productbeeld("cryotex-cooling-comforter").src }], totaalCents: 8900, punten: 89, betaalHref: "#betalen" };
const BETAALD: AccountBestelling = {
  nummer: "12345",
  datum: "15 december 2026",
  bron: "winkel",
  staat: "betaald",
  producten: [
    { naam: "Memory Foam Pillow", variant: "50 × 70 cm", foto: productbeeld("cryotex-cooling-pillow").src },
    { naam: "Bamboekatoen lakenset", variant: "Ocean Teal, 160 × 200 cm", foto: productbeeld("signature-4-delige-beddengoedset-ocean-teal").src },
  ],
  totaalCents: 14700,
  punten: 147,
  factuurHref: "#factuur",
};
const GEBRUIKT = { code: "SS-11AB-22CD", korting: "SRD 195 ($5)", geldigTot: "1 december 2027", staat: "gebruikt", gebruiktOp: "12 december 2026" } as const;

const Heel = ({ id, titel, children }: { id: string; titel: string; children: ReactNode }) => (
  <section id={id} aria-label={titel} className="sectie">
    <p className="inhoud letter-klein text-muted">{titel}</p>
    {children}
  </section>
);

export default async function Pagina() {
  alleenDemo();
  const leeg = async () => {
    "use server";
    return null;
  };
  const tekort = async () => {
    "use server";
    return "Je hebt nog niet genoeg punten om in te wisselen.";
  };
  return (
    <>
      <OnderdelenKop titel="Mijn account" />
      <Deel titel="Inloggen als pagina">
        <InlogPaginaVoorbeeld />
      </Deel>
      <Deel titel="Inloggen als pop-up, en zonder WhatsApp">
        <div className="grid gap-10">
          <InlogVensterVoorbeeld />
          <InlogPaginaVoorbeeld wa={false} />
        </div>
      </Deel>
      <Heel id="punten" titel="Punten">
        <AccountKader deel="punten" uitloggen={niets}>
          <PuntenVoorbeeld codes={[GEBRUIKT]} />
          <GeschiedenisKaart
            regels={[
              { titel: "Ingewisseld voor SRD 195 korting", regel: "29 december 2026", punten: "100 punten eraf" },
              { titel: "Bestelling 12346", regel: "29 december 2026. Je betaling is nog niet binnen.", punten: "89 punten onderweg" },
              { titel: "Bestelling 12345", regel: "15 december 2026. Je betaling is binnen.", punten: "147 punten erbij" },
            ]}
          />
        </AccountKader>
      </Heel>
      <Heel id="bestellingen" titel="Bestellingen">
        <AccountKader deel="bestellingen" uitloggen={niets}>
          <Bestelkaart bestelling={OPEN} />
          <Bestelkaart bestelling={BETAALD} />
        </AccountKader>
      </Heel>
      <Heel id="gegevens" titel="Gegevens">
        <AccountKader deel="gegevens" uitloggen={niets}>
          <GegevensVoorbeeld klant={KLANT} />
        </AccountKader>
      </Heel>
      <Deel titel="Losse toestanden">
        <div className="grid items-start gap-10 md:grid-cols-2">
          <Vak naam="Nog geen punten">
            <PuntenKaart punten={0} onderweg={0} onInwissel={leeg} />
          </Vak>
          <Vak naam="Onder nul">
            <PuntenKaart punten={0} tekort={11} onderweg={0} gebruikt onInwissel={leeg} />
          </Vak>
          <Vak naam="Nog geen code">
            <CodesKaart codes={[]} />
          </Vak>
          <Vak naam="Verlopen code (eigen tekst)">
            <CodesKaart codes={[{ ...GEBRUIKT, staat: "verlopen" }]} />
          </Vak>
          <Vak naam="Inwisselen lukt niet">
            <PuntenKaart punten={120} onderweg={0} gebruikt onInwissel={tekort} />
          </Vak>
          <Vak naam="Betaalbewijs gestuurd">
            <Bestelkaart bestelling={{ ...OPEN, staat: "bewijs", bewijsHref: "#bewijs" }} />
          </Vak>
          <Vak naam="Vervallen (eigen tekst)">
            <Bestelkaart bestelling={{ ...OPEN, staat: "vervallen", punten: 0 }} />
          </Vak>
          <Vak naam="Terugbetaald (eigen tekst)">
            <Bestelkaart bestelling={{ ...OPEN, staat: "terugbetaald", punten: 0 }} />
          </Vak>
          <Vak naam="Met punten betaald, zonder vastgelegde koers">
            <Bestelkaart bestelling={{ ...BETAALD, bron: "online", srd: null, gebruikt: "100 punten gebruikt, SRD 195 korting" }} />
          </Vak>
          <Vak naam="Geen bestellingen (niet getekend)">
            <GeenBestellingen href="/" />
          </Vak>
          <Vak naam="Nummer nog niet bevestigd, zonder mailadres">
            <GegevensVoorbeeld klant={{ ...KLANT, bevestigd: false, email: "" }} />
          </Vak>
        </div>
      </Deel>
    </>
  );
}
