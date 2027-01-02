// Alles onder het koopdeel dat niets hoeft te onthouden: hulpblok, uitklappers, verhaalblok, productkaartjes.
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { whatsappHelpUrl } from "@/config/site";
import { bedrag } from "@/lib/view/bedrag";
import { voorladen } from "@/lib/view/links";
import type { Beeld } from "@/lib/view/types";
import { Heading } from "../Heading";
import { ArrowBadge, ChevronIcon } from "../Icons";
import { SupportPhoto } from "../Support";
import { NogNodig } from "../ui/Vragen";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";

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
  /** null: gemarkeerd leeg vak. */
  beeld: Beeld | null;
}

/** Cloud Dancer blok met tekst en foto om en om; op de telefoon staat de tekst altijd boven zijn foto. */
export function Verhaalblok({ delen, label = "Over dit product" }: { delen: VerhaalDeel[]; label?: string }) {
  return (
    <section aria-label={label} className="inhoud sectie">
      <div className="grid gap-12 rounded-3xl bg-sand px-5 py-10 md:gap-20 md:px-10 md:py-20">
        {delen.map(({ kop, tekst, beeld }, i) => (
          <div key={kop} className="mx-auto grid w-full max-w-220 items-center gap-6 md:grid-cols-2 md:gap-14">
            <div className={`grid gap-2 md:gap-4 ${i % 2 ? "md:order-2" : ""}`}>
              <Heading className="letter-sectie">{kop}</Heading>
              <p className="letter-tekst text-muted">{tekst}</p>
            </div>
            <div className="relative aspect-4/3 overflow-hidden rounded-2xl bg-paper">
              {beeld ? <Image src={beeld.src} alt={beeld.alt} fill sizes="(min-width: 960px) 412px, (min-width: 768px) 45vw, 90vw" className="object-cover" /> : <NogNodig className="absolute inset-4">Foto nog nodig</NogNodig>}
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
              {bedrag(product.srd)}
            </span>
          )
        )}
      </span>
      <ArrowBadge className="size-8 md:size-10" />
    </Link>
  );
}

/** "Andere klanten bekijken ook": twee naast elkaar, op de telefoon een rij om te vegen. */
export function BekijkOok({ producten, titel = "Andere klanten bekijken ook" }: { producten: KaartjeProduct[]; titel?: string }) {
  if (producten.length === 0) return null;
  return (
    <section aria-label={titel} className="inhoud sectie overflow-x-clip">
      <Heading className="letter-sectie">{titel}</Heading>
      <ul className="scrollbar-none relative -mx-(--marge) mt-6 flex snap-x snap-mandatory scroll-px-(--marge) gap-4 overflow-x-auto px-(--marge) md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0">
        {producten.map((p) => (
          <li key={p.href} className="w-80.5 max-w-[88%] shrink-0 snap-start md:w-auto md:max-w-none">
            <Productkaartje product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
