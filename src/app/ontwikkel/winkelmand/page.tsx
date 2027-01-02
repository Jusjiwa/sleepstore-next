import type { Metadata } from "next";
import { Winkelkaart } from "@/components/blokken/Winkelkaart";
import { AANRADERS, KAART_MET_MATEN, MANDREGELS } from "@/lib/view/voorbeelden";
import { alleenDemo, Deel, OnderdelenKop, Vak } from "../delen";
import { MandVoorbeeld } from "./toestanden";

export const metadata: Metadata = { title: "Onderdelen: winkelmand en zoeken", robots: { index: false, follow: false } };

export default function Pagina() {
  alleenDemo();
  return (
    <>
      <OnderdelenKop titel="Winkelmand en zoeken" />
      <Deel titel="In de mand leggen: het mandje opent Kies je maat, of legt het er direct in">
        <div className="grid max-w-154 grid-cols-2 gap-4 md:gap-6">
          <Winkelkaart product={KAART_MET_MATEN} naamregels={2} />
          <Winkelkaart product={AANRADERS[1]} naamregels={2} />
        </div>
      </Deel>
      <Deel titel="Winkelmand">
        <div className="grid items-start gap-10 vol:grid-cols-2">
          <Vak naam="Met account">
            <MandVoorbeeld begin={[MANDREGELS[0], MANDREGELS[2]]} ingelogd />
          </Vak>
          <Vak naam="Zonder account, drie artikelen">
            <MandVoorbeeld begin={MANDREGELS} />
          </Vak>
          <Vak naam="Zonder aanraders">
            <MandVoorbeeld begin={MANDREGELS.slice(0, 1)} zonder />
          </Vak>
          <Vak naam="Leeg">
            <MandVoorbeeld begin={[]} />
          </Vak>
        </div>
      </Deel>
    </>
  );
}
