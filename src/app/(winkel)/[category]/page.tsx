// Categoriepagina. Staat vooraf klaar uit de catalogus; alleen Hoeslakens heeft filters, met de keuze in het adres.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { CategorieKop } from "@/components/categorie/CategorieKop";
import { CategorieVragen } from "@/components/categorie/CategorieVragen";
import { FilterRaster } from "@/components/categorie/FilterRaster";
import { Keuzehulp } from "@/components/categorie/Keuzehulp";
import { Raster } from "@/components/categorie/Raster";
import { VergelijkRaster } from "@/components/categorie/Vergelijkkaart";
import { JsonLd } from "@/components/JsonLd";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { categorie, CATEGORIEEN } from "@/config/categorieen";
import { getCategory } from "@/config/structure";
import { CATEGORIETEKSTEN } from "@/content/categorieen";
import { LAKENSET_KEUZEHULP } from "@/content/producten";
import { vragenBijCategorie, vragenBijProduct } from "@/content/vragen";
import { winkel } from "@/lib/catalog";
import type { WinkelProduct } from "@/lib/catalog/winkel";
import { IS_DEMO } from "@/lib/flags";
import { categorieSeo, kruimelpad, kruimelsVoorPagina, metadataVan } from "@/lib/seo";
import { filters, kaarten, kopfoto, KOPFOTO_NODIG, vergelijking } from "@/lib/view/categorie";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";

/** Een onbekend adres wacht op de hele pagina, zodat het meteen een echte 404 is en niet eerst een 200. */
export const ensureStatic = "navigation";

/** Een categorie zonder producten (sierkussens op de echte winkel) heeft geen pagina. */
const vind = (w: WinkelProduct[], slug: string) => (w.some((p) => p.categorie === slug) ? categorie(slug) : undefined);

export async function generateStaticParams() {
  const w = await winkel();
  return CATEGORIEEN.filter((c) => vind(w, c.slug)).map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const w = await winkel();
  const c = vind(w, (await params).category);
  return c ? metadataVan(categorieSeo(c.slug), kopfoto(w, c.slug)) : { title: "Deze pagina bestaat niet" };
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const w = await winkel();
  const c = vind(w, (await params).category);
  if (!c) notFound();
  const tekst = CATEGORIETEKSTEN[c.slug];
  const producten = kaarten(w, c.slug);
  const vergelijk = vergelijking(w, c.slug);
  return (
    <>
      <JsonLd blokken={[kruimelpad(kruimelsVoorPagina(c.naam, c.href))]} />
      <div className="inhoud">
        <Kruimelregel pagina={c.naam} />
      </div>
      <CategorieKop titel={tekst?.kop ?? c.naam} regel={tekst?.regel ?? getCategory(c.slug)?.intro} beeld={kopfoto(w, c.slug)} nodig={IS_DEMO ? (KOPFOTO_NODIG[c.slug] ?? "Foto nog nodig") : undefined} />
      <div className="inhoud pt-6 md:pt-10">
        {c.filters ? (
          <Suspense fallback={<Raster producten={producten} label={c.naam} smal voorrang />}>
            <FilterRaster {...filters(w, c.slug)} label={c.naam} />
          </Suspense>
        ) : vergelijk ? (
          <VergelijkRaster kaarten={vergelijk} label={c.naam} />
        ) : (
          <Raster producten={producten} label={c.naam} voorrang />
        )}
      </div>
      <Recensieblok recensies={HOMEPAGE_RECENSIES} />
      {c.slug === "lakensets" && <Keuzehulp {...LAKENSET_KEUZEHULP} />}
      <Winkelblok />
      <CategorieVragen vragen={c.slug === "gift-vouchers" ? vragenBijProduct("gift-voucher") : vragenBijCategorie(c.slug)} stukken={tekst?.tekstblok ?? []} />
    </>
  );
}
