// Kaart op de pagina Hoofdkussens: twee punten en vier eigenschappen om kussens naast elkaar te leggen.
import Link from "next/link";
import { voorladen } from "@/lib/view/links";
import type { CardProduct } from "@/lib/view/types";
import { Kaartprijs, OVER_DE_KAART } from "../blokken/ProductblokKaart";
import { TegelFoto } from "../blokken/TegelFoto";
import { UitverkochtLabel, VoorraadRegel } from "../blokken/Winkelkaart";
import { Heading } from "../Heading";
import { CheckIcon } from "../Icons";

export interface Eigenschap {
  naam: string;
  /** Wat de streepjes betekenen: "Heel stevig". */
  tekst: string;
  /** Van de tien streepjes: eerst leeg, dan vol, dan licht (licht is het deel dat je zelf instelt). */
  leeg?: number;
  vol: number;
  licht?: number;
}

export function Vergelijkkaart({ product, pluspunten, eigenschappen, eerst }: { product: CardProduct; eerst?: boolean; pluspunten: string[]; eigenschappen: Eigenschap[] }) {
  const weg = product.voorraad === "uitverkocht";
  return (
    <article className="relative grid content-start">
      <TegelFoto beeld={product.beeld} maat="(min-width: 1400px) 398px, (min-width: 1100px) 33vw, (min-width: 768px) 50vw, 100vw" gedimd={weg} eerst={eerst}>
        {weg && <UitverkochtLabel />}
      </TegelFoto>
      <Heading as="h3" className="letter-kaart mt-4">
        {product.naam}
      </Heading>
      <ul className="mt-3 grid gap-2">
        {pluspunten.map((p) => (
          <li key={p} className="letter-tekst flex gap-2.5 font-normal">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-sand text-bottle">
              <CheckIcon className="size-3" strokeWidth={3} />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <dl className="mt-5 grid gap-3">
        {eigenschappen.map(({ naam, tekst, leeg = 0, vol, licht = 0 }) => (
          <div key={naam} className="letter-klein flex items-center gap-2">
            <dt className="w-20 shrink-0 text-muted">{naam}</dt>
            <dd className="flex min-w-0 flex-1 items-center justify-between gap-2">
              <span aria-hidden="true" className="flex gap-1">
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} className={`h-1.5 w-2.5 rounded-full vol:w-3.25 ${i < leeg || i >= leeg + vol + licht ? "bg-line" : i < leeg + vol ? "bg-dcb" : "bg-dcb/35"}`} />
                ))}
              </span>
              <span className="text-right">{tekst}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 grid gap-2">
        <Kaartprijs srd={product.prijsSrd} />
        <VoorraadRegel voorraad={product.voorraad} />
      </div>
      {/* Het hele kaartje is de link; de gele pil is hoe hij eruitziet. */}
      <Link href={product.href} prefetch={voorladen(product.href)} aria-label={`Bekijk kussen: ${product.naam}`} className={`knop mt-4 bg-action muis:bg-action-hover ${OVER_DE_KAART}`}>
        Bekijk kussen
      </Link>
    </article>
  );
}

export function VergelijkRaster({ kaarten, label }: { kaarten: React.ComponentProps<typeof Vergelijkkaart>[]; label: string }) {
  return (
    <>
      {/* Zonder tussenkop slaat de pagina een niveau over: van de paginatitel naar de naam op een kaart. */}
      <Heading className="sr-only">Producten</Heading>
      <ul aria-label={label} className="grid gap-10 md:grid-cols-2 md:gap-x-6 md:gap-y-20 kop:grid-cols-3">
        {kaarten.map((k, i) => (
          <li key={k.product.slug}>
            <Vergelijkkaart {...k} eerst={i === 0} />
          </li>
        ))}
      </ul>
    </>
  );
}
