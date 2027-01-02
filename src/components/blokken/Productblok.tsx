// Gekleurd blok met producten: een onderdeel voor elk blok. Kleur, beeld, titel, tekst en producten zijn te wisselen.
// Het gekleurde vlak eindigt halverwege de fototegels; de kaarten zelf staan op de gewone pagina.
import Image from "next/image";
import Link from "next/link";
import { voorladen } from "@/lib/view/links";
import type { Beeld, CardProduct } from "@/lib/view/types";
import { Heading } from "../Heading";
import { ArrowIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";
import { Slider } from "../ui/Slider";
import { ProductblokKaart, ShopTegel } from "./ProductblokKaart";

const KLEUREN = { dcb: "bg-dcb", ginger: "bg-ginger", mallard: "bg-mallard" } as const;

export interface ProductblokProps {
  /** Een vaste regelafbreking geef je met \n. */
  titel: string;
  kleur: keyof typeof KLEUREN;
  producten: CardProduct[];
  /** Waar "Shop nu", "Bekijk alles" en de laatste tegel heen gaan, met de tekst van die tegel. */
  shop: { tekst: string; href: string };
  tekst?: string;
  /** Met beeld: groot vlak rechts en een grote titel. Zonder: alleen een titelregel met "Bekijk alles". */
  beeld?: Beeld;
  naamregels?: number;
}

export function Productblok({ titel, kleur, producten, shop, tekst, beeld, naamregels }: ProductblokProps) {
  if (producten.length === 0) return null; // winkel onbereikbaar of alles weg: geen leeg gekleurd vlak
  const naam = titel.replace("\n", " ");
  return (
    <section aria-label={naam} className="sectie overflow-x-clip">
      <div className="inhoud">
        <div className="rij-maat">
          <div
            className={`${KLEUREN[kleur]} -mx-(--marge) px-(--marge) text-white md:-mx-(--uitloop) md:rounded-2xl md:px-(--uitloop) ${
              beeld ? "pt-4 pb-[calc(1.5rem+var(--tegel)/2)] md:pt-10 md:pb-[calc(2.5rem+var(--tegel)/2)]" : "pt-4 pb-[calc(1rem+var(--tegel)/2)] md:pt-6 md:pb-[calc(1.5rem+var(--tegel)/2)]"
            }`}
          >
            {beeld ? (
              <div className="flex flex-col-reverse gap-6 kop:grid kop:grid-cols-[1fr_56.774%] kop:items-center kop:gap-10">
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-4">
                    <Heading className="letter-blok min-w-0 flex-1 whitespace-pre-line">{titel}</Heading>
                    <Link href={shop.href} prefetch={voorladen(shop.href)} aria-label={shop.tekst} className="-mr-2 grid size-11 shrink-0 place-items-center kop:hidden">
                      <ArrowIcon className="size-7" strokeWidth={2.25} />
                    </Link>
                  </div>
                  {tekst && <p className="letter-tekst mt-2 max-w-100 kop:mt-4">{tekst}</p>}
                  <KnopLink href={shop.href} prefetch={voorladen(shop.href)} aria-label={`Shop nu: ${naam}`} className="mt-6 w-75 max-kop:hidden">
                    Shop nu
                  </KnopLink>
                </div>
                <div className="relative h-45 overflow-hidden rounded-xl bg-sand md:h-auto md:aspect-2/1">
                  <Image src={beeld.src} fill alt={beeld.alt} sizes="(min-width: 1400px) 704px, (min-width: 1100px) 55vw, 100vw" className="object-cover" />
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4">
                <Heading className="letter-sectie min-w-0 flex-1 max-md:text-kaart max-md:leading-11">{titel}</Heading>
                <Link href={shop.href} prefetch={voorladen(shop.href)} aria-label={`Bekijk alles: ${naam}`} className="letter-knop -mr-2 flex h-11 shrink-0 items-center gap-2 px-2 md:-mr-1 md:px-1">
                  <span className="max-md:hidden">Bekijk alles</span>
                  <ArrowIcon className="size-7" strokeWidth={2.25} />
                </Link>
              </div>
            )}
          </div>
          <Slider label={naam} className="mt-[calc(var(--tegel)/-2)]">
            {producten.map((p) => (
              <ProductblokKaart key={p.slug} product={p} naamregels={naamregels} />
            ))}
            <ShopTegel key="shop" tekst={shop.tekst} href={shop.href} />
          </Slider>
        </div>
      </div>
    </section>
  );
}
