// Productpagina. Staat vooraf klaar uit de catalogus; de keuze uit het adres (?kleur= en ?maat=) leest de browser zelf.
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Filmblok } from "@/components/blokken/Filmblok";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { Vragenblok } from "@/components/blokken/Vragenblok";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { JsonLd } from "@/components/JsonLd";
import { NietInMand } from "@/components/product/NietInMand";
import { BekijkOok, Hulpblok, Keurmerk, Productkaartje, RecensieLijst, Specificaties, Uitklappers, Verhaalblok } from "@/components/product/onder";
import { ProductBovenkant } from "@/components/product/ProductBovenkant";
import { Cijfers, Kenmerken, Vergelijking } from "@/components/product/uitleg";
import { HotspotExplainer } from "@/components/shop/HotspotExplainer";
import { EIGEN_BEELDEN } from "@/config/beelden";
import { EXTRAS } from "@/config/extras";
import { PRODUCTTEKSTEN } from "@/content/producten";
import { vragenBijProduct } from "@/content/vragen";
import { winkel } from "@/lib/catalog";
import { paginaSlugs, productpagina } from "@/lib/catalog/winkel";
import { IS_DEMO } from "@/lib/flags";
import { kruimelsVoorProduct, metadataVan, productBlokken, productSeo } from "@/lib/seo";
import { bekijkOok, bovenkant, combineer, filmVan, kenmerkenVan, onderhoudVan, specificatiesVan, verhaalVan } from "@/lib/view/koopproduct";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";

/** Een onbekend adres wacht op de hele pagina, zodat het meteen een echte 404 is en niet eerst een 200. */
export const ensureStatic = "navigation";

export async function generateStaticParams() {
  return paginaSlugs(await winkel(), { ontwerp: true }).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const pagina = productpagina(await winkel(), (await params).slug);
  if (pagina?.soort !== "pagina") return { title: "Deze pagina bestaat niet" };
  return metadataVan(productSeo(pagina), (pagina.kleur?.fotos ?? pagina.product.fotos)[0]);
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const w = await winkel();
  const pagina = productpagina(w, (await params).slug);
  if (!pagina) notFound();
  // Een kleur die bij een ander product hoort. next.config.ts stuurt deze al door; dit is voor een nieuwe kleur.
  if (pagina.soort === "doorverwijzing") permanentRedirect(pagina.naar);

  const { product: p, kleur } = pagina;
  const slug = kleur?.slug ?? p.slug;
  const tekst = PRODUCTTEKSTEN[p.sleutel];
  const extra = EXTRAS[slug] ?? EXTRAS[p.slug] ?? {};
  const boven = bovenkant(pagina);
  const voucher = p.categorie === "gift-vouchers";
  const kruimels = kruimelsVoorProduct(pagina);

  const specificaties = specificatiesVan(p);
  const onderhoud = onderhoudVan(p);
  const geschikt = tekst?.geschikt;
  const uitklappers = [
    geschikt && {
      titel: geschikt.kop,
      inhoud: (
        <>
          <p>{geschikt.inleiding}</p>
          <ul className="mt-2 grid list-disc gap-1 pl-5">
            {geschikt.punten.map((punt) => (
              <li key={punt}>{punt}</li>
            ))}
          </ul>
        </>
      ),
    },
    specificaties.length > 0 && { titel: "Specificaties", inhoud: <Specificaties regels={specificaties} /> },
    onderhoud && { titel: onderhoud.kop, inhoud: <div className="grid gap-2">{onderhoud.alineas.map((a) => <p key={a}>{a}</p>)}</div> },
    { titel: "Recensies", inhoud: <RecensieLijst recensies={HOMEPAGE_RECENSIES.slice(0, 3)} /> },
  ].filter((u) => !!u);

  const combinatie = combineer(w, pagina);
  const kenmerken = kenmerkenVan(pagina);
  const verhaal = verhaalVan(pagina);
  const film = filmVan(pagina);
  // Paper: bij de hoofdkussens en de dekbedset staan de recensies alleen in de uitklapper.
  const recensieblok = p.categorie !== "hoofdkussens" && p.sleutel !== "deluxe-percale-dekbedset";
  const los = EIGEN_BEELDEN[slug]?.pakket ?? EIGEN_BEELDEN[slug]?.vrijstaand;

  return (
    <>
      <JsonLd blokken={productBlokken(pagina)} />
      {/* data-productpagina: verbergt de regel met recensies en USP's onder de kop (globals.css). */}
      <div data-productpagina className="inhoud">
        <ProductBovenkant {...boven} metAdres kruimels={{ tussen: kruimels.slice(1, -1).map(({ naam, pad }) => ({ naam, href: pad })) }}>
          {!voucher && <Hulpblok onderwerp={boven.product.onderwerp} />}
          {/* Zonder verhaalblok eronder staan de specificaties meteen open (Paper: hoeslaken, sierkussen, gift voucher). */}
          <Uitklappers items={uitklappers} eersteOpen={uitklappers[0].titel === "Specificaties" && !["dekbedden", "lakensets"].includes(p.categorie)} />
          {combinatie && (
            <NietInMand als="div" nummers={combinatie.nummers} className="mt-8">
              <Productkaartje product={combinatie} as="h2" />
            </NietInMand>
          )}
        </ProductBovenkant>
      </div>
      {extra.hotspots && (
        <HotspotExplainer image={extra.hotspots.image} set={extra.hotspots.set} crop={extra.hotspots.crop} tilt={extra.hotspots.tilt} shadow={extra.hotspots.shadow}>
          {extra.hotspots.oekoTex && <Keurmerk />}
        </HotspotExplainer>
      )}
      {kenmerken && <Kenmerken {...kenmerken} />}
      {/* De films zijn nog niet aangeleverd: op de echte winkel staat het blok er pas als er een film is. */}
      {film && (film.film.adres || IS_DEMO) && <Filmblok {...film} demo={IS_DEMO} />}
      {tekst?.cijfers && <Cijfers {...tekst.cijfers} />}
      {tekst?.vergelijking && <Vergelijking {...tekst.vergelijking} beeld={los ? { ...los, alt: "" } : null} />}
      {verhaal.length > 0 && <Verhaalblok delen={verhaal} />}
      {recensieblok && <Recensieblok recensies={HOMEPAGE_RECENSIES} />}
      <Winkelblok />
      <Vragenblok vragen={vragenBijProduct(p.sleutel, await bezorgen())} />
      <BekijkOok producten={bekijkOok(w, pagina)} />
    </>
  );
}
