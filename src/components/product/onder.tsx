// Alles onder het koopdeel dat niets hoeft te onthouden: hulpblok, uitklappers, verhaalblok, productkaartjes.
import Image from "next/image";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { whatsappHelpUrl } from "@/config/site";
import { srdGetal } from "@/lib/money";
import { LINKS, voorladen } from "@/lib/view/links";
import type { Beeld, Recensie } from "@/lib/view/types";
import { RecensieScore } from "../blokken/RecensieScore";
import { Heading } from "../Heading";
import { ArrowBadge, ChevronIcon } from "../Icons";
import { SupportPhoto } from "../Support";
import { TekstLink } from "../ui/Knop";
import { VeegRij } from "../ui/VeegRij";
import { NogNodig } from "../ui/Vragen";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";
import { NietInMand } from "./NietInMand";

/** "Kom je er niet helemaal uit?" Op de telefoon staat het gezicht naast de knop, die dan een tekstballon is. */
export function Hulpblok({ onderwerp }: { onderwerp: string }) {
  const href = whatsappHelpUrl(onderwerp);
  return (
    <aside className="mt-8 grid gap-4 rounded-xl bg-selected-tint p-4">
      <div className="flex items-center gap-4">
        <SupportPhoto className="size-14 max-md:hidden" />
        <div>
          <Heading as="h2" className="font-display text-titel leading-7">
            Kom je er niet helemaal uit?
          </Heading>
          <p className="text-knop">Geen zorgen, we helpen je graag verder.</p>
        </div>
      </div>
      <WhatsAppKnop tekst="Stuur bericht via WhatsApp" href={href} vol className="max-md:hidden" />
      <div className="flex items-end gap-3 md:hidden">
        <SupportPhoto className="size-12" />
        <WhatsAppKnop tekst="Stuur bericht" href={href} vol className="min-h-12 rounded-bl-none!" />
      </div>
    </aside>
  );
}

/** Uitklappers in de rechterkolom: "Voor wie is dit kussen geschikt?", "Specificaties", "Recensies". */
export function Uitklappers({ items, eersteOpen = false }: { items: { titel: string; inhoud: ReactNode }[]; eersteOpen?: boolean }) {
  return (
    <div className="mt-6 border-t border-haar">
      {items.map(({ titel, inhoud }, i) => (
        <details key={titel} open={eersteOpen && i === 0} className="border-b border-haar">
          <summary className="group flex min-h-14 items-center justify-between gap-4 py-2">
            <Heading as="h2" className="min-w-0 flex-1 font-display text-titel-t leading-[1.546875rem]">
              {titel}
            </Heading>
            <ChevronIcon className="chev size-5 groep-muis:text-muted" />
          </summary>
          <div className="letter-tekst pb-5 text-muted">{inhoud}</div>
        </details>
      ))}
    </div>
  );
}

export function Specificaties({ regels }: { regels: { naam: string; waarde: string }[] }) {
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-x-4 gap-y-2 text-knop font-normal">
      {regels.map((r) => (
        <div key={r.naam} className="contents">
          <dt className="text-muted">{r.naam}</dt>
          <dd className="text-ink">{r.waarde}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface VerhaalDeel {
  kop: string;
  tekst: string;
  /** null: gemarkeerd leeg vak. positie: uitsnede (CSS object-position). passend: los product, helemaal in beeld. */
  beeld: (Beeld & { positie?: string; passend?: boolean }) | null;
}

/** Cloud Dancer blok met tekst en foto om en om; op de telefoon staat de tekst altijd boven zijn foto. */
export function Verhaalblok({ delen, label = "Over dit product" }: { delen: VerhaalDeel[]; label?: string }) {
  return (
    <section aria-label={label} className="inhoud sectie">
      <div className="grid gap-12 rounded-3xl bg-sand px-5 py-10 md:gap-20 md:px-10 md:py-20">
        {delen.map(({ kop, tekst, beeld }, i) => (
          <div key={kop} className="mx-auto grid w-full max-w-220 items-center gap-6 md:grid-cols-2 md:gap-14">
            <div className={`grid gap-2 md:gap-4 ${i % 2 ? "md:order-2" : ""}`}>
              <Heading className="letter-sectie">
                {/* Twee korte zinnen: elke zin blijft bij elkaar op een regel. */}
                {kop.split(/(?<=\.) /).map((zin, j) => (
                  <Fragment key={zin}>
                    {j > 0 && " "}
                    <span className="inline-block">{zin}</span>
                  </Fragment>
                ))}
              </Heading>
              <p className="letter-tekst text-muted">{tekst}</p>
            </div>
            <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-paper">
              {beeld ? <Image src={beeld.src} alt={beeld.alt} fill sizes="(min-width: 960px) 412px, (min-width: 768px) 45vw, 90vw" className={beeld.passend ? "object-contain p-4" : "object-cover"} style={{ objectPosition: beeld.positie }} /> : <NogNodig className="absolute inset-4">Foto nog nodig</NogNodig>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export interface KaartjeProduct {
  naam: string;
  href: string;
  beeld: Beeld | null;
  /** Hele SRD. null: geen prijs bekend, dan ook geen regel. */
  srd: number | null;
  /** WooCommerce ID's van alle varianten: ligt er een in de mand, dan staat het kaartje er niet. */
  nummers?: number[];
  /** In plaats van alleen de prijs: "5.031 · $129. 2 kussenslopen inbegrepen." */
  regel?: string;
}

/** Breed kaartje met foto, naam, prijs en een pijl. */
export function Productkaartje({ product, as = "h3" }: { product: KaartjeProduct; as?: "h2" | "h3" }) {
  return (
    <Link href={product.href} prefetch={voorladen(product.href)} className="group flex h-full items-center gap-3 rounded-xl border border-haar bg-paper p-3 focus-visible:rounded-xl md:gap-4 md:p-4 muis:border-edge">
      <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-sand md:size-24">
        {product.beeld && <Image src={product.beeld.src} width={product.beeld.breedte} height={product.beeld.hoogte} alt="" sizes="96px" draggable={false} className="size-full object-cover" />}
      </span>
      <span className="min-w-0 flex-1">
        <Heading as={as} className={product.regel ? "font-display text-titel-t leading-6" : "letter-titel"}>
          {product.naam}
        </Heading>
        {product.regel ? (
          <span className="block text-knop text-muted">{product.regel}</span>
        ) : (
          product.srd !== null && (
            <span className="block text-titel-t font-medium leading-5.5">
              <span className="sr-only">SRD </span>
              {srdGetal(product.srd)}
            </span>
          )
        )}
      </span>
      <ArrowBadge className="size-8 md:size-10" />
    </Link>
  );
}

/** "Andere klanten bekijken ook": drie of twee naast elkaar, op de telefoon een rij om te vegen. */
export function BekijkOok({ producten, titel = "Andere klanten bekijken ook" }: { producten: KaartjeProduct[]; titel?: string }) {
  if (producten.length === 0) return null;
  return (
    <section aria-label={titel} className="inhoud sectie overflow-x-clip [&:not(:has(li:not([hidden])))]:hidden">
      <Heading className="letter-sectie">{titel}</Heading>
      <VeegRij className={`scrollbar-none relative -mx-(--marge) mt-6 flex snap-x snap-mandatory scroll-px-(--marge) gap-4 overflow-x-auto px-(--marge) md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 ${producten.length === 3 ? "kop:grid-cols-3" : ""}`}>
        {producten.map((p) => (
          <NietInMand key={p.href} nummers={p.nummers} className="w-80.5 max-w-[88%] shrink-0 snap-start md:w-auto md:max-w-none">
            <Productkaartje product={p} />
          </NietInMand>
        ))}
      </VeegRij>
    </section>
  );
}

/** Een paar recensies in de uitklapper, met een link naar de rest. */
export function RecensieLijst({ recensies }: { recensies: Recensie[] }) {
  return (
    <div className="grid gap-4">
      <RecensieScore />
      {recensies.map((r) => (
        <figure key={r.naam}>
          <blockquote className="whitespace-pre-line">{r.tekst}</blockquote>
          <figcaption className="letter-klein mt-1">
            <b className="font-bold text-ink">{r.naam}</b>, {r.bron}
          </figcaption>
        </figure>
      ))}
      <TekstLink href={LINKS.recensies} prefetch={voorladen(LINKS.recensies)} className="relative justify-self-start after:absolute after:-inset-y-2.5 after:inset-x-0">
        Alle recensies
      </TekstLink>
    </div>
  );
}

/** Het keurmerk onder "kijkje in het kussen", alleen bij een product dat het certificaat heeft. */
export const Keurmerk = () => (
  <p className="mt-6 flex items-center gap-4 text-knop text-muted">
    <Image src="/brand/oeko-tex-standard-100.svg" alt="" width={430} height={600} unoptimized className="h-14 w-10 shrink-0 object-contain" />
    <span>
      <b className="font-bold text-ink">OEKO-TEX® STANDARD 100</b>
      <br />
      Gecertificeerd en getest op schadelijke stoffen.
    </span>
  </p>
);
