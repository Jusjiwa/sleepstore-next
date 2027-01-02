import Image from "next/image";
import type { Beeld } from "@/lib/view/types";
import { Heading } from "../Heading";
import { NogNodig } from "../ui/Vragen";

/** Titelvak van een categorie. Desktop: Cloud Dancer met een foto rechts. Telefoon: alleen titel en regel. */
export function CategorieKop({ titel, regel, beeld, nodig }: { titel: string; regel?: string; beeld: (Beeld & { positie?: string }) | null; /** Wat er ontbreekt als er geen foto is. Zonder dit blijft het vak leeg. */ nodig?: string }) {
  return (
    <div className="vlak pt-2 md:pt-4">
      <div className="items-center overflow-hidden rounded-xl md:flex md:h-85 md:justify-between md:bg-sand">
        <div className="grid gap-2 md:w-1/2 md:max-w-125 md:px-(--uitloop) kop:w-auto">
          <Heading as="h1" className="letter-sectie md:max-kop:text-[2rem]">
            {titel}
          </Heading>
          {regel && <p className="letter-tekst text-muted">{regel}</p>}
        </div>
        {beeld ? (
          <div className="relative h-full w-200 max-w-1/2 shrink-0 kop:max-w-[60%] max-md:hidden">
            {/* Op de telefoon staat de foto er niet: lazy, dan haalt hij hem ook niet op. */}
            <Image src={beeld.src} alt={beeld.alt} fill sizes="(min-width: 1400px) 800px, (min-width: 768px) 60vw, 1px" fetchPriority="high" className="object-cover" style={{ objectPosition: beeld.positie }} />
          </div>
        ) : (
          nodig && <NogNodig className="mr-(--uitloop) h-65 w-[46%] kop:w-[58%] max-md:hidden!">{nodig}</NogNodig>
        )}
      </div>
    </div>
  );
}
