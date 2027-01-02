// Wat er onder het zoekveld staat: zes categorieën zolang er niets getypt is, passende categorieën en producten tijdens
// het typen, of een regel met WhatsApp als er niets past. Desktop: een vlak onder de kop. Telefoon: onder elkaar.
import Image from "next/image";
import Link from "next/link";
import { whatsappHelpUrl } from "@/config/site";
import { bedrag } from "@/lib/view/bedrag";
import { LINKS, voorladen } from "@/lib/view/links";
import type { Beeld } from "@/lib/view/types";
import { zoek, type ZoekBron, type ZoekCategorie, type ZoekProduct } from "@/lib/view/zoek";
import { BerichtIcon, ChevronRightIcon, CloseIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";

const MEESTE = 6;

const Foto = ({ beeld, className = "" }: { beeld: Beeld | null; className?: string }) => (
  <span className={`relative size-16 shrink-0 overflow-hidden rounded-xl bg-sand kop:size-22 ${className}`}>{beeld && <Image src={beeld.src} alt="" fill sizes="88px" className="object-cover" />}</span>
);

const CategorieRij = ({ categorie, foto = false }: { categorie: ZoekCategorie; /** Op desktop met foto en zonder pijl. */ foto?: boolean }) => (
  <li>
    <Link href={categorie.href} prefetch={voorladen(categorie.href)} className={`flex items-center justify-between gap-4 font-display text-kaart-t muis:underline kop:text-titel ${foto ? "min-h-12 kop:min-h-22 kop:justify-start" : "min-h-12"}`}>
      {foto && <Foto beeld={categorie.beeld ?? null} className="max-kop:hidden" />}
      {categorie.naam}
      <ChevronRightIcon className={`size-5 ${foto ? "kop:hidden" : ""}`} strokeWidth={2.25} />
    </Link>
  </li>
);

const ProductRij = ({ product }: { product: ZoekProduct }) => (
  <li>
    <Link href={product.href} prefetch={voorladen(product.href)} className="group flex items-center gap-4">
      <Foto beeld={product.beeld} />
      <span className="min-w-0">
        <span className="block font-display text-titel-t groep-muis:underline kop:text-titel">{product.naam}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-4">
          {product.srd !== null && (
            <span className="text-tekst font-medium">
              <span className="sr-only">SRD </span>
              {bedrag(product.srd)}
            </span>
          )}
          {product.uitverkocht && (
            <span className="letter-klein flex items-center gap-1.5 text-soldout">
              <CloseIcon className="size-3" strokeWidth={3} />
              Uitverkocht
            </span>
          )}
        </span>
      </span>
    </Link>
  </li>
);

const ZesCategorieen = ({ categorieen, kolommen }: { categorieen: ZoekCategorie[]; kolommen: string }) => (
  <ul aria-label="Categorieën" className={`kop:grid kop:gap-x-10 kop:gap-y-4 ${kolommen}`}>
    {categorieen.filter((c) => c.beeld).map((c) => <CategorieRij key={c.naam} categorie={c} foto />)}
  </ul>
);

export function Zoekvoorstel({ bron, tekst }: { bron: ZoekBron; tekst: string }) {
  const uitslag = zoek(bron, tekst);
  const vraag = tekst.trim();
  if (!uitslag) return <ZesCategorieen categorieen={bron.categorieen} kolommen="kop:grid-cols-3" />;
  const { producten, categorieen } = uitslag;

  if (producten.length + categorieen.length === 0) {
    return (
      <div className="grid gap-2 kop:grid-cols-3 kop:grid-rows-[auto_1fr] kop:gap-x-10 kop:gap-y-6">
        <p role="status" className="text-tekst max-w-75 text-muted max-kop:max-w-none kop:pt-2">
          We vonden niets voor “{vraag}”. Kijk hier eens, of stuur ons een bericht.
        </p>
        <div className="kop:col-span-2 kop:col-start-2 kop:row-span-2 kop:row-start-1">
          <ZesCategorieen categorieen={bron.categorieen} kolommen="kop:grid-cols-2" />
        </div>
        <a href={whatsappHelpUrl()} className="knop mt-4 bg-sand muis:bg-sand-deep kop:col-start-1 kop:row-start-2 kop:mt-0 kop:w-75 kop:self-start">
          <BerichtIcon className="size-6" />
          WhatsApp ons
        </a>
      </div>
    );
  }

  return (
    <div className="grid gap-4 kop:grid-cols-3 kop:grid-rows-[auto_1fr] kop:gap-x-10 kop:gap-y-10">
      <p role="status" className="sr-only">
        {producten.length === 1 ? "1 product gevonden" : `${producten.length} producten gevonden`}
      </p>
      {categorieen.length > 0 && (
        <ul aria-label="Categorieën" className="kop:w-75">
          {categorieen.map((c) => <CategorieRij key={c.naam} categorie={c} />)}
        </ul>
      )}
      {producten.length > 0 && (
        <ul aria-label="Producten" className="grid gap-4 kop:col-span-2 kop:col-start-2 kop:row-span-2 kop:row-start-1 kop:grid-cols-2 kop:content-start kop:gap-x-10">
          {producten.slice(0, MEESTE).map((p) => <ProductRij key={p.naam + p.href} product={p} />)}
        </ul>
      )}
      {producten.length > 0 && (
        <KnopLink href={`${LINKS.zoeken}?q=${encodeURIComponent(vraag)}`} prefetch={false} soort="tweede" className="max-kop:mt-2 kop:col-start-1 kop:row-start-2 kop:w-75 kop:self-end">
          Bekijk alle resultaten
        </KnopLink>
      )}
    </div>
  );
}
