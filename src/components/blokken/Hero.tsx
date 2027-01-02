import Image, { getImageProps } from "next/image";
import Link from "next/link";
import { voorladen } from "@/lib/view/links";
import type { Beeld } from "@/lib/view/types";
import { Heading } from "../Heading";
import { ChevronRightIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";

export interface HeroProps {
  /** Hooguit twee regels; \n breekt af. */
  titel: string;
  /** Op de telefoon staat een kortere tekst. */
  tekst: string;
  tekstTelefoon: string;
  knop: { tekst: string; href: string };
  foto: { desktop: Beeld; telefoon: Beeld };
  banners: { naam: string; regel: string; href: string; beeld: Beeld }[];
}

export function Hero({ titel, tekst, tekstTelefoon, knop, foto, banners }: HeroProps) {
  const sizes = "(min-width: 1400px) 1320px, 100vw";
  const { props: desktop } = getImageProps({ src: foto.desktop.src, width: foto.desktop.breedte, height: foto.desktop.hoogte, alt: "", sizes });
  const { props: telefoon } = getImageProps({ src: foto.telefoon.src, width: foto.telefoon.breedte, height: foto.telefoon.hoogte, alt: foto.telefoon.alt, sizes, loading: "eager", fetchPriority: "high" });
  return (
    <section aria-labelledby="hero" className="vlak md:pt-6">
      <div className="relative">
        <div className="relative h-125 overflow-hidden rounded-2xl bg-vignette md:h-153.5">
          <picture>
            <source media="(min-width: 768px)" srcSet={desktop.srcSet ?? desktop.src} sizes={sizes} />
            <img {...telefoon} alt={foto.telefoon.alt} className="absolute inset-0 size-full object-cover object-top md:object-[30%_0]" />
          </picture>
          <div className="hero-vignet absolute inset-0" />
          <div className="absolute inset-x-6 bottom-6 text-white md:inset-x-auto md:bottom-auto md:left-10 md:top-25 md:w-[calc(100%-5rem)] md:max-w-150">
            <Heading as="h1" id="hero" className="letter-hero text-wrap whitespace-pre-line">
              {titel}
            </Heading>
            <p className="letter-tekst mt-2 whitespace-pre-line md:hidden">{tekstTelefoon}</p>
            <p className="letter-tekst mt-4 max-w-100 max-md:hidden">{tekst}</p>
            <KnopLink href={knop.href} className="mt-4 md:mt-6 md:min-h-11">
              {knop.tekst}
            </KnopLink>
          </div>
        </div>
        {/* Desktop: twee banners op de foto. Telefoon: een rij onder de foto die je opzij veegt. */}
        <ul className="-mx-(--marge) mt-4 flex snap-x snap-mandatory scroll-px-(--marge) gap-4 overflow-x-auto px-(--marge) scrollbar-none md:absolute md:inset-x-6 md:bottom-10 md:mx-auto md:mt-0 md:max-w-234 md:overflow-visible md:px-0">
          {banners.map((b) => (
            <li key={b.naam} className="w-72 shrink-0 snap-start md:w-auto md:flex-1">
              <Link
                href={b.href}
                prefetch={voorladen(b.href)}
                className="group flex h-20 items-center gap-3 rounded-xl bg-sand px-4 focus-visible:rounded-xl max-md:focus-visible:-outline-offset-2 md:h-22 md:gap-4 md:border md:border-line md:bg-paper md:px-3.75 md:shadow-banner"
              >
                <Image src={b.beeld.src} width={b.beeld.breedte} height={b.beeld.hoogte} alt="" sizes="80px" className="h-11.25 w-18 object-contain mix-blend-multiply md:h-12.5 md:w-20" />
                <span className="min-w-0 flex-1">
                  <span className="letter-knop block">{b.naam}</span>
                  <span className="letter-klein mt-1 text-muted max-md:hidden md:max-kop:hidden kop:block">{b.regel}</span>
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-action transition-colors duration-(--duration-kleur) ease-[ease] groep-muis:bg-action-hover">
                  <ChevronRightIcon className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
