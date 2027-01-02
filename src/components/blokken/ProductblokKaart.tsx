import Link from "next/link";
import { bedrag } from "@/lib/view/bedrag";
import { voorladen } from "@/lib/view/links";
import type { Beeld, CardProduct } from "@/lib/view/types";
import { Heading } from "../Heading";
import { ArrowIcon } from "../Icons";
import { NogNodig } from "../ui/Vragen";
import { MandKnop } from "./MandKnop";
import { TegelFoto } from "./TegelFoto";
import { UitverkochtLabel } from "./Winkelkaart";

/** Het hele kaartje is de link; alleen het mandje ligt erbovenop. */
export const OVER_DE_KAART = "after:absolute after:inset-0 after:content-['']";

/** Prijs op een kaart: alleen het SRD bedrag, zonder "SRD" en zonder "vanaf". Een schermlezer hoort de munt wel. */
export function Kaartprijs({ srd }: { srd: number | null }) {
  if (srd === null) return <NogNodig>Prijs nog nodig</NogNodig>;
  return (
    <p className="letter-prijs tabular-nums">
      <span className="sr-only">SRD </span>
      {bedrag(srd)}
    </p>
  );
}

/** naamregels: zoveel regels houdt elke kaart in de rij vrij voor de naam, zodat de prijzen op een lijn staan. */
export function ProductblokKaart({ product, naamregels = 1 }: { product: CardProduct; naamregels?: number }) {
  const weg = product.voorraad === "uitverkocht";
  return (
    <article className="relative">
      <TegelFoto beeld={product.beeld} gedimd={weg}>
        {weg && <UitverkochtLabel />}
      </TegelFoto>
      <Link href={product.href} prefetch={voorladen(product.href)} className={OVER_DE_KAART}>
        <Heading as="h3" ruim={naamregels > 2} className="letter-kaart mt-4" style={{ minHeight: `calc(${naamregels} * 1lh)` }}>
          {product.naam}
        </Heading>
      </Link>
      {product.regel && <p className="letter-klein text-muted">{product.regel}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <Kaartprijs srd={product.prijsSrd} />
        <MandKnop naam={product.naam} href={product.href} mandregel={product.mandregel} uitverkocht={weg} />
      </div>
    </article>
  );
}

/** Tegel met alleen een naam: een categorie of een product zonder prijs. */
export function NaamKaart({ naam, href, beeld }: { naam: string; href: string; beeld: Beeld }) {
  return (
    <article className="relative">
      <TegelFoto beeld={beeld} />
      <Link href={href} prefetch={voorladen(href)} className={OVER_DE_KAART}>
        <Heading as="h3" className="letter-kaart mt-4">
          {naam}
        </Heading>
      </Link>
    </article>
  );
}

/** Laatste tegel van een rij: geel rondje met pijl en de tekst "Shop hoofdkussens". */
export function ShopTegel({ tekst, href, vulHoogte = false }: { tekst: string; href: string; /** Even hoog als de kaarten ernaast (recensies) in plaats van de fototegel. */ vulHoogte?: boolean }) {
  return (
    <Link
      href={href}
      prefetch={voorladen(href)}
      draggable={false}
      className={`group flex flex-col items-center justify-center gap-4 rounded-xl bg-sand p-4 text-center transition-colors duration-(--duration-kleur) ease-[ease] focus-visible:rounded-xl focus-visible:-outline-offset-2 active:bg-sand-deep muis:bg-sand-deep ${vulHoogte ? "h-full" : "aspect-square md:aspect-[292/366]"}`}
    >
      <span className="grid size-13 place-items-center rounded-full bg-action md:size-16">
        <ArrowIcon className="size-6 md:size-7" strokeWidth={2.25} />
      </span>
      <span className="letter-kaart">{tekst}</span>
    </Link>
  );
}
