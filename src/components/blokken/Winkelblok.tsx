import { getImageProps } from "next/image";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import { Heading } from "../Heading";
import { ArrowIcon, ClockIcon, PinIcon } from "../Icons";

const PUNTEN = ["Persoonlijk advies op maat", "Probeer dekbedden en kussens zelf uit", "Makkelijk bereikbaar in Hermitage Mall"];

const Regel = ({ teken, children }: { teken: ReactNode; children: ReactNode }) => (
  <li className="letter-tekst flex items-center gap-2 md:gap-3">
    <span className="text-muted">{teken}</span>
    {children}
  </li>
);

/** "Liever eerst ervaren?": uitnodiging om in de winkel te komen kijken. */
export function Winkelblok({ vooraan = false }: { /** Staat de foto bij het openen al in beeld, zoals op de contactpagina: dan laadt hij meteen en met voorrang. */ vooraan?: boolean }) {
  const maat = { alt: "", ...(vooraan && { loading: "eager", fetchPriority: "high" } as const), sizes: "(min-width: 1400px) 1320px, 100vw" };
  const { props: telefoon } = getImageProps({ ...maat, src: "/ontwerp/winkel-telefoon.webp", width: 1074, height: 720 });
  const { props: desktop } = getImageProps({ ...maat, src: "/ontwerp/winkel.webp", width: 1739, height: 580 });
  return (
    <section aria-labelledby="winkelblok" className="sectie">
      <div className="vlak">
        <div className="relative kop:min-h-110 kop:overflow-hidden kop:rounded-2xl kop:px-8 kop:py-7.5">
          <picture>
            <source media="(min-width: 1100px)" srcSet={desktop.srcSet ?? desktop.src} sizes={maat.sizes} />
            <img {...telefoon} alt="Lagen van een kussen voelen" className="h-60 w-full rounded-xl object-cover md:h-100 kop:absolute kop:inset-0 kop:h-full kop:rounded-none kop:object-left" />
          </picture>
          <div className="relative grid gap-6 pt-6 md:max-kop:px-(--uitloop) kop:ml-auto kop:w-126 kop:rounded-xl kop:bg-paper kop:p-8">
            <div className="grid gap-2">
              <Heading id="winkelblok" className="letter-sectie">
                Liever eerst ervaren?
              </Heading>
              <p className="letter-tekst text-muted">Bezoek onze winkel in Hermitage Mall en ervaar zelf het comfort van ons slaaptextiel.</p>
            </div>
            <ul className="grid gap-3">
              {PUNTEN.map((p) => (
                <Regel key={p} teken={<ArrowIcon className="size-5" />}>
                  {p}
                </Regel>
              ))}
            </ul>
            <ul className="mt-2 grid gap-3">
              <Regel teken={<PinIcon className="size-5" />}>
                <a href={SITE.mapsUrl} className="streep relative after:absolute after:-inset-y-2.5 after:inset-x-0">
                  {SITE.address.line1} <span className="max-md:block">(boven de DA)</span>
                </a>
              </Regel>
              <Regel teken={<ClockIcon className="size-5" />}>
                <span className="md:hidden">{SITE.uren.kort}</span>
                <span className="max-md:hidden">{SITE.uren.lang}</span>
              </Regel>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
