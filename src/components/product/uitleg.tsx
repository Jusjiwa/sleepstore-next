// Blokken onder de lakenset en het Cooling Dekbed (Paper): kenmerken met foto, cijfers en de vergelijking.
import Image from "next/image";
import type { Vergelijking as Tekst } from "@/content/producten";
import type { Beeld } from "@/lib/view/types";
import { Heading } from "../Heading";
import { CheckIcon, CloseIcon } from "../Icons";
import { VeegRij } from "../ui/VeegRij";
import { NogNodig } from "../ui/Vragen";
import type { VerhaalDeel } from "./onder";

/** Foto met kop en tekst eronder, drie of vier naast elkaar. Telefoon: een rij om te vegen. */
export function Kenmerken({ titel, blokken }: { titel: string; blokken: VerhaalDeel[] }) {
  return (
    <section aria-label={titel} className="inhoud sectie overflow-x-clip">
      <Heading ruim className="letter-sectie">
        {titel}
      </Heading>
      <VeegRij label={titel} className={`scrollbar-none relative -mx-(--marge) mt-6 flex snap-x snap-mandatory scroll-px-(--marge) gap-4 overflow-x-auto px-(--marge) md:mx-0 md:grid md:gap-6 md:overflow-visible md:px-0 ${blokken.length > 3 ? "md:grid-cols-2 kop:grid-cols-4" : "md:grid-cols-3"}`}>
        {blokken.map(({ kop, tekst, beeld }) => (
          <li key={kop} className="grid w-75 max-w-[88%] shrink-0 snap-start content-start gap-4 md:w-auto md:max-w-none">
            <div className="relative aspect-4/5 overflow-hidden rounded-xl bg-sand md:aspect-auto md:h-91.25">
              {beeld ? <Image src={beeld.src} alt={beeld.alt} fill sizes="(min-width: 1100px) 400px, (min-width: 768px) 50vw, 300px" draggable={false} className="object-cover" /> : <NogNodig className="absolute inset-4">Foto nog nodig</NogNodig>}
            </div>
            <div className="grid gap-2">
              <Heading as="h3" ruim className="font-display text-titel-t leading-6 md:text-titel md:leading-7">
                {kop}
              </Heading>
              <p className="letter-tekst text-muted">{tekst}</p>
            </div>
          </li>
        ))}
      </VeegRij>
    </section>
  );
}

/** Drie percentages met hun bron eronder. Alleen met een bron die erbij staat. */
export function Cijfers({ titel, rijen, bron }: { titel: string; rijen: { procent: number; tekst: string }[]; bron: string }) {
  return (
    <section aria-label={titel} className="inhoud sectie">
      <Heading className="letter-sectie">{titel}</Heading>
      <ul className="mt-6 grid gap-4 md:grid-cols-3 md:gap-6">
        {rijen.map(({ procent, tekst }) => (
          <li key={procent} className="flex items-center gap-4 rounded-xl bg-sand p-4 md:block md:p-6 kop:p-10">
            <p className="w-18 shrink-0 font-display text-sectie-t md:w-auto kop:text-blok">{procent}%</p>
            <p className="letter-tekst md:mt-2">{tekst}</p>
          </li>
        ))}
      </ul>
      <p className="letter-klein mt-4 text-muted">{bron}</p>
    </section>
  );
}

/** Wat anderen verkopen links, ons product rechts; op de telefoon staat ons product bovenaan. */
export function Vergelijking({ titel, inleiding, zij, wij, beeld }: Tekst & { /** Het product, vrijstaand. */ beeld: Beeld | null }) {
  const vakken = [
    { ...zij, ons: false },
    { ...wij, ons: true },
  ];
  return (
    <section aria-label={titel} className="inhoud sectie">
      <div className="grid gap-2">
        <Heading ruim className="letter-sectie">
          {titel}
        </Heading>
        <p className="letter-tekst text-muted">{inleiding}</p>
      </div>
      <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-6">
        {vakken.map(({ kop, punten, ons }) => (
          <div key={kop} className={`rounded-xl p-6 kop:p-10 ${ons ? "bg-sand max-md:order-first" : "border border-line"}`}>
            {/* Past de foto niet naast het langste woord (320 breed), dan komt hij eronder. */}
            <div className="flex flex-wrap items-center justify-between gap-4 md:min-h-30">
              <Heading as="h3" ruim className={`min-w-min flex-1 ${ons ? "max-w-82.5" : ""} font-display text-[1.375rem] leading-7 kop:text-[1.75rem] kop:leading-9`}>
                {kop}
              </Heading>
              {ons && beeld && <Image src={beeld.src} width={beeld.breedte} height={beeld.hoogte} alt="" sizes="180px" className="h-20 w-25 shrink-0 object-contain mix-blend-multiply kop:h-30 kop:w-45" />}
            </div>
            <ul className="mt-4 grid gap-3 md:mt-6 md:gap-4">
              {punten.map((punt) => (
                <li key={punt} className={`letter-tekst flex gap-3 ${ons ? "" : "text-muted"}`}>
                  {ons ? <CheckIcon className="mt-0.5 size-5 text-bottle" /> : <CloseIcon className="mt-0.5 size-5 text-soldout" />}
                  {punt}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
