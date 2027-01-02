"use client";
import { Bestelbalk } from "@/components/product/Bestelbalk";
import { Seintje } from "@/components/product/Seintje";
import { Vak } from "../delen";

const wacht = () => new Promise<"verbinding">((klaar) => setTimeout(() => klaar("verbinding"), 1500));

export const Seintjes = () => (
  <div className="grid gap-10 md:grid-cols-2 kop:grid-cols-3">
    <Vak naam="Leeg (versturen lukt hier met opzet niet)">
      <Seintje wat="dit kussen" onVerstuur={wacht} />
    </Vak>
    <Vak naam="Ingelogd">
      <Seintje wat="deze kleur" beginNummer="0000000" onVerstuur={wacht} />
    </Vak>
    <Vak naam="Gelukt">
      <Seintje wat="deze maat" begin="gelukt" onVerstuur={wacht} />
    </Vak>
    <Vak naam="Fout nummer">
      <Seintje wat="dit kussen" begin="nummer" beginNummer="0000" onVerstuur={wacht} />
    </Vak>
    <Vak naam="Niet verstuurd">
      <Seintje wat="dit kussen" begin="verbinding" beginNummer="0000000" onVerstuur={wacht} />
    </Vak>
  </div>
);

export const Balk = () => <Bestelbalk los naam="Cooling Dekbed" keuze="200 × 220 cm" cents={8900} foto="/ontwerp/producten/cooling-dekbed.webp" onBestel={() => {}} />;
