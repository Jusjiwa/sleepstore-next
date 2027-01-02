import { LINKS } from "@/lib/view/links";
import type { Recensie } from "@/lib/view/types";
import { Heading } from "../Heading";
import { Slider } from "../ui/Slider";
import { ShopTegel } from "./ProductblokKaart";
import { RecensieScore } from "./RecensieScore";
import { Recensiekaart } from "./Recensiekaart";

/** Rij met recensies van klanten. Zijn er geen, dan is er ook geen blok: geen titel, geen lege kaarten. */
export function Recensieblok({ recensies, titel = "Dit zeggen onze klanten" }: { recensies: Recensie[]; titel?: string }) {
  if (recensies.length === 0) return null;
  return (
    // Een sectie snijdt af wat eronder uitsteekt (later-tekenen): de schaduw van de kaarten moet er dus in passen.
    <section aria-label={titel} className="sectie -mb-10 overflow-x-clip pb-10">
      <div className="inhoud">
        <div className="rij-maat">
          <Slider
            vorm="recensies"
            label={titel}
            // De rij heeft ruimte nodig voor de schaduw van de kaarten.
            rijClassName="pt-4 pb-10 mt-2 -mb-10"
            kop={
              <div className="grid gap-2">
                <Heading className="letter-sectie">{titel}</Heading>
                <RecensieScore />
              </div>
            }
          >
            {recensies.map((r) => (
              <Recensiekaart key={r.naam} recensie={r} />
            ))}
            <ShopTegel key="alle" tekst="Alle recensies" href={LINKS.recensies} vulHoogte />
          </Slider>
        </div>
      </div>
    </section>
  );
}
