"use client";
// De inhoud van de winkelmand: artikelen, totaal, spaarpunten, knoppen en "Past hier goed bij". Zonder venster en
// zonder opslag, dus overal te tonen; MandVenster zet hem in de pop-up en koppelt hem aan de echte mand.
// "Afrekenen" blijft altijd in beeld: het blok met het totaal plakt onderaan.
import Image from "next/image";
import Link from "next/link";
import { countItems, lineKey, MAX_QTY_PER_LINE, subtotalCents, type CartLine } from "@/lib/cart";
import { SITE } from "@/config/site";
import { bedragDelen, bespaarTekst } from "@/lib/money";
import { LINKS, voorladen } from "@/lib/view/links";
import { spaarpunten as punten } from "@/lib/checkout-schema";
import type { Mandinfo, RegelInfo } from "@/lib/view/mandinfo";
import type { Reken } from "@/lib/view/munt";
import type { CardProduct } from "@/lib/view/types";
import { MandKnop } from "../blokken/MandKnop";
import { VoorraadRegel } from "../blokken/Winkelkaart";
import { Heading } from "../Heading";
import { MinusIcon, PlusIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { SluitKnop } from "../ui/SluitKnop";
import { VarkenRondje } from "../ui/Spaarvarken";
import { VeegRij } from "../ui/VeegRij";

/** "SRD 975 ($25)": het bedrag gewoon, de dollar kleiner en grijs. */
export function Muntprijs({ cents, className = "text-titel-t", klein = "letter-klein", reken = bedragDelen }: { cents: number; className?: string; klein?: string; /** Anders dan de koers van vandaag: bij afrekenen en betalen. */ reken?: Reken }) {
  const { srd, usd } = reken(cents);
  return (
    <span className={`whitespace-nowrap font-medium ${className}`}>
      {srd} <span className={`${klein} text-muted`}>{usd}</span>
    </span>
  );
}

export const MandFoto = ({ src, className }: { src: string | null; className: string }) => (
  <span className={`relative block shrink-0 overflow-hidden rounded-lg bg-sand ${className}`}>{src && <Image src={src} alt="" fill sizes="104px" className="object-cover" />}</span>
);

const aantalTekst = (n: number) => (n === 1 ? "1 artikel" : `${n} artikelen`);

function Mandregel({ regel, info, onAantal }: { regel: CartLine; info?: RegelInfo; onAantal: (sleutel: string, aantal: number) => void }) {
  const sleutel = lineKey(regel);
  const korting = bespaarTekst((info?.bespaarCents ?? 0) * regel.qty, info?.procent ?? 0);
  const naam = regel.variant ? `${regel.name}, ${regel.variant}` : regel.name;
  const stap = "relative after:absolute after:-inset-px grid size-10.5 place-items-center rounded-full indruk focus-visible:rounded-full disabled:opacity-30 muis:bg-sand md:size-11.5";
  return (
    <li className="flex gap-4 border-b border-line py-4">
      <MandFoto src={regel.image} className="size-24 md:size-26" />
      <div className="grid min-w-0 flex-1 content-start md:grid-cols-[1fr_auto] md:gap-x-4">
        <div className="min-w-0">
          <Link href={regel.href} prefetch={voorladen(regel.href)} className="relative block text-knop font-bold after:absolute after:inset-x-0 after:-inset-y-2.5 muis:underline">
            {regel.name}
          </Link>
          {regel.variant && (
            <p className="letter-klein mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
              {regel.variant}
              {/* Zelfde pil als in het aantalvakje op de productpagina: de korting zit al in de prijs. */}
              {korting && <span className="rounded-full bg-soldout px-2 font-bold text-white">{korting}</span>}
            </p>
          )}
          {info?.nalevering && <VoorraadRegel voorraad="nalevering" />}
        </div>
        <p className="mt-1.5 md:mt-0 md:text-right">
          <Muntprijs cents={regel.priceCents * regel.qty} />
        </p>
        <div className="mt-3 flex items-center justify-between gap-2 md:col-span-2 md:mt-2">
          <div role="group" aria-label={`Aantal ${naam}`} className="flex w-28 items-center justify-between rounded-full border border-field">
            <button type="button" onClick={() => onAantal(sleutel, regel.qty - 1)} aria-label={regel.qty === 1 ? `${naam} verwijderen` : "Eén minder"} className={stap}>
              <MinusIcon className="size-4" />
            </button>
            <span aria-live="polite" className="text-knop font-bold tabular-nums">
              {regel.qty}
            </span>
            <button type="button" onClick={() => onAantal(sleutel, regel.qty + 1)} disabled={regel.qty >= MAX_QTY_PER_LINE} aria-label="Eén meer" className={stap}>
              <PlusIcon className="size-4" />
            </button>
          </div>
          <button type="button" onClick={() => onAantal(sleutel, 0)} aria-label={`Verwijderen: ${naam}`} className="letter-klein streep min-h-11 text-muted muis:text-ink">
            Verwijderen
          </button>
        </div>
      </div>
    </li>
  );
}

/** Klein kaartje onder het totaal. Is er nog een maat te kiezen, dan opent het mandje "Kies je maat". */
function Aanrader({ product }: { product: CardProduct }) {
  return (
    <article>
      <Link href={product.href} prefetch={voorladen(product.href)} tabIndex={-1} aria-hidden="true" className="relative block h-28 overflow-hidden rounded-lg bg-sand md:h-30">
        {product.beeld && <Image src={product.beeld.src} alt="" fill sizes="228px" draggable={false} className="object-cover" />}
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <Link href={product.href} prefetch={voorladen(product.href)} className="letter-klein relative block font-bold after:absolute after:inset-x-0 after:-inset-y-3 muis:underline">
            {product.naam}
          </Link>
          {product.prijsUsdCents !== null && <Muntprijs cents={product.prijsUsdCents} className="letter-klein" klein="" />}
        </div>
        <MandKnop product={product} />
      </div>
    </article>
  );
}

export function Winkelmand({
  regels,
  aanraders = [],
  ingelogd = false,
  regelinfo = {},
  titelId,
  onAantal,
  onSluit,
  onAfrekenen,
}: {
  regels: CartLine[];
  /** Hooguit drie; de keuze komt uit de catalogus. */
  aanraders?: CardProduct[];
  /** null: nog niet bekend. De regel over punten houdt dan zijn plek vrij. */
  ingelogd?: boolean | null;
  /** Per regel wat de winkel erover weet, zoals de staffelkorting. */
  regelinfo?: Mandinfo["regels"];
  titelId?: string;
  onAantal: (sleutel: string, aantal: number) => void;
  onSluit: () => void;
  onAfrekenen: () => void;
}) {
  const aantal = countItems(regels);
  const totaal = subtotalCents(regels);
  const spaar = punten(totaal);
  const kop = (
    <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-line bg-paper pb-4 pt-4 md:pb-6 md:pt-8">
      <div className="min-w-0 flex-1">
        <Heading id={titelId} className="text-titel leading-7 md:text-2xl md:leading-8">
          Je winkelmand
        </Heading>
        {aantal > 0 && <p className="text-tekst text-muted">{aantalTekst(aantal)}</p>}
      </div>
      <SluitKnop onClick={onSluit} className="-mr-1 md:mr-0" />
    </header>
  );

  if (aantal === 0) {
    return (
      <div className="flex min-h-full flex-col px-4 md:px-8 md:pb-8">
        {kop}
        <p className="text-tekst py-10 text-center text-muted">
          Je winkelmand is leeg. Hulp nodig bij het kiezen? Bel{" "}
          <a href={`tel:${SITE.phone.tel}`} className="relative whitespace-nowrap after:absolute after:-inset-x-2 after:-inset-y-3">
            {SITE.phone.display}
          </a>
          .
        </p>
        {/* Op de telefoon onderaan, waar anders Afrekenen staat. */}
        <div className="max-md:mt-auto max-md:border-t max-md:border-line max-md:pb-[max(1rem,env(safe-area-inset-bottom))] max-md:pt-4">
          <Knop soort="tweede" vol onClick={onSluit}>
            Verder winkelen
          </Knop>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col px-4 md:px-8">
      {kop}
      <ul aria-label="Artikelen">
        {regels.map((r) => (
          <Mandregel key={lineKey(r)} regel={r} info={regelinfo[lineKey(r)]} onAantal={onAantal} />
        ))}
      </ul>
      {/* Op de telefoon staat dit blok onder de aanraders en vast aan de onderrand. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-auto border-t border-line bg-paper px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 max-md:order-2 md:mx-0 md:-mt-px md:px-0 md:pb-6 md:pt-6">
        <p aria-live="polite" className="flex items-baseline justify-between gap-4">
          <span className="text-knop font-bold">Totaal</span>
          <Muntprijs cents={totaal} className="text-titel md:text-2xl md:leading-8" klein="text-tekst" />
        </p>
        {(spaar > 0 || !ingelogd) && (
          <p className={`letter-klein mt-2 flex items-center gap-1.5 ${ingelogd === null ? "invisible" : ""}`}>
            <VarkenRondje />
            {ingelogd ? (
              <span>
                Met deze bestelling spaar je <b className="font-bold">{spaar} {spaar === 1 ? "punt" : "punten"}</b>.
              </span>
            ) : (
              <span>
                <Link href={LINKS.account} prefetch={false} className="streep relative after:absolute after:-inset-x-2 after:-inset-y-3.5">
                  Log in
                </Link>{" "}
                om punten te sparen.
              </span>
            )}
          </p>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2 md:mt-6">
          <Knop soort="tweede" vol onClick={onSluit} className="px-2!">
            Verder winkelen
          </Knop>
          <Knop vol onClick={onAfrekenen}>
            Afrekenen
          </Knop>
        </div>
      </div>
      {aanraders.length > 0 && (
        <section aria-label="Past hier goed bij" className="pb-6 pt-4 max-md:order-1 md:border-t md:border-line md:pb-8 md:pt-6">
          <Heading as="h3" className="letter-titel">
            Past hier goed bij
          </Heading>
          <VeegRij className="scrollbar-none relative -mx-4 mt-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0">
            {aanraders.slice(0, 3).map((p) => (
              <li key={p.slug} className="w-57 shrink-0 snap-start md:w-auto">
                <Aanrader product={p} />
              </li>
            ))}
          </VeegRij>
        </section>
      )}
    </div>
  );
}
