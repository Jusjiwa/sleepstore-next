// Kaart op een categoriepagina en in zoekresultaten: met voorraadregel, kleuren en het label "Uitverkocht".
import Link from "next/link";
import { voorladen } from "@/lib/view/links";
import type { CardProduct } from "@/lib/view/types";
import { Heading } from "../Heading";
import { CheckIcon, ClockIcon, CloseIcon } from "../Icons";
import { Kleurbolletjes } from "../ui/Kleurbolletjes";
import { Mandje, OntwerpLabel } from "./Mandje";
import { Kaartprijs, OVER_DE_KAART } from "./ProductblokKaart";
import { TegelFoto } from "./TegelFoto";

export const UitverkochtLabel = () => (
  <span className="letter-klein absolute left-2 top-2 rounded-full bg-soldout px-3 py-1 font-bold text-white md:left-4 md:top-4">Uitverkocht</span>
);

/** Regel met een vinkje, kruisje of, bij nalevering, een klok. Een verwachte week staat er niet bij: die geeft de winkel niet. */
export function VoorraadRegel({ voorraad, voluit }: { voorraad: CardProduct["voorraad"]; /** Ook op de telefoon de hele zin: op de productpagina is daar plek voor, op een kaart niet. */ voluit?: boolean }) {
  const stijl = "letter-klein flex h-5 items-center gap-1.5 font-semibold";
  if (voorraad === "nalevering") {
    return (
      <p className={stijl}>
        <ClockIcon className="size-3" strokeWidth={2.75} />
        Nog niet op voorraad
      </p>
    );
  }
  if (voorraad === "uitverkocht") {
    return (
      <p className={`${stijl} text-soldout`}>
        <CloseIcon className="size-3" strokeWidth={3} />
        Uitverkocht
      </p>
    );
  }
  const bijna = voorraad === "bijna-uitverkocht";
  return (
    <p className={`${stijl} ${bijna ? "text-oker" : "text-bottle"}`}>
      <CheckIcon className="size-3" strokeWidth={3} />
      {bijna && voluit ? (
        "Let op, bijna uitverkocht!"
      ) : bijna ? (
        <>
          <span className="md:hidden">Bijna uitverkocht</span>
          <span className="max-md:hidden">Let op, bijna uitverkocht!</span>
        </>
      ) : (
        "Op voorraad"
      )}
    </p>
  );
}

export function Winkelkaart({ product, naamregels = 1, maat = "(min-width: 1400px) 292px, (min-width: 768px) 33vw, 50vw", eerst }: { product: CardProduct; naamregels?: number; maat?: string; /** Direct in beeld: niet uitstellen. */ eerst?: boolean }) {
  const weg = product.voorraad === "uitverkocht";
  return (
    <article className="relative">
      <TegelFoto beeld={product.beeld} maat={maat} gedimd={weg} eerst={eerst}>
        {weg && <UitverkochtLabel />}
        {product.status === "notConfigured" && <OntwerpLabel />}
      </TegelFoto>
      {/* Onder 390 breed past een lange naam in een halve kolom alleen in 18/24 (bouwregel uit de ontwerpwaarden). */}
      <Link href={product.href} prefetch={voorladen(product.href)} className={OVER_DE_KAART}>
        <Heading as="h3" ruim={naamregels > 2} className="letter-kaart mt-4 max-[389px]:text-titel-t" style={{ minHeight: `calc(${naamregels} * 1lh)` }}>
          {product.naam}
        </Heading>
      </Link>
      {product.regel && <p className="letter-klein text-muted">{product.regel}</p>}
      <div className="mt-2 flex items-center justify-between gap-2">
        <Kaartprijs srd={product.prijsSrd} />
        <Mandje product={product} />
      </div>
      <div className="mt-2 grid gap-2">
        <VoorraadRegel voorraad={product.voorraad} />
        <Kleurbolletjes kleuren={product.kleuren} />
      </div>
    </article>
  );
}
