// Productpagina: links de foto's, rechts alles om te kiezen en te bestellen. Daaronder uitleg en andere producten.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allProductSlugs, familyViews, productPage } from "@/lib/catalog";
import { Breadcrumb } from "@/components/shop/Breadcrumb";
import { ColorLinks } from "@/components/shop/ColorLinks";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { Gallery } from "@/components/shop/Gallery";
import { ProductPurchase } from "@/components/shop/ProductPurchase";
import { HelpBox } from "@/components/shop/HelpBox";
import { Accordion, CATEGORY_FAQ, DetailAccordion, Faq, ProductJsonLd, SHARED_FAQ, SpecList, StoreVisit, Story } from "@/components/shop/sections";
import { ReviewsAccordion, StoreReviews } from "@/components/StoreReviews";
import { CheckIcon } from "@/components/Icons";
import { Heading } from "@/components/Heading";
import type { CategorySlug } from "@/config/structure";

/** Wat er goed bij past: na de eigen categorie komen deze categorieën in "Andere klanten bekijken ook". */
const GOES_WITH: Record<CategorySlug, CategorySlug[]> = {
  hoeslakens: ["kussenslopen", "lakensets", "oplegmatrassen"],
  lakensets: ["dekbedden", "hoofdkussens"],
  dekbedden: ["dekbedovertrekken", "hoofdkussens"],
  dekbedovertrekken: ["dekbedden", "hoeslakens"],
  kussenslopen: ["hoofdkussens", "hoeslakens"],
  hoofdkussens: ["kussenslopen", "dekbedden"],
  oplegmatrassen: ["hoeslakens", "hoofdkussens"],
  "bad-en-beauty": ["gift-vouchers", "kussenslopen"],
  "gift-vouchers": ["hoofdkussens", "dekbedden"],
};

export async function generateStaticParams() {
  return (await allProductSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const data = await productPage((await params).slug);
  if (!data) return {};
  const name = data.member.color ? `${data.family.title} ${data.member.color}` : data.family.title;
  const img = data.product.images[0];
  return {
    title: name,
    description: `${data.family.tagline} Gratis ophalen in Hermitage Mall of zaterdag bezorgd in Paramaribo.`.slice(0, 300),
    alternates: { canonical: `/product/${data.product.slug}` },
    openGraph: img ? { images: [{ url: img.src }] } : undefined,
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const data = await productPage((await params).slug);
  if (!data) notFound();
  const { product, family, category, member, swatches } = data;
  const type = category.types?.find((t) => t.slug === family.type);
  const displayName = member.color && swatches.length > 1 ? `${family.title} ${member.color}` : family.title;

  // Eerst de eigen categorie, daarna wat erbij past. Op voorraad eerst (familyViews sorteert zo).
  const all = await familyViews((f) => f.slug !== family.slug);
  const own = all.filter((v) => v.family.category === family.category && v.inStock);
  const others = GOES_WITH[family.category].flatMap((c) => all.filter((v) => v.family.category === c && v.inStock).slice(0, 2));
  const related = [...own.slice(0, 2), ...others, ...own.slice(2)].slice(0, 4);

  // Verhaalblokken uit de tekst van de winkel. Heeft een blok geen eigen foto, dan een foto uit de galerij (niet de hoofdfoto).
  const spare = product.images.slice(1).reverse();
  const story = product.content.story.map((block, i) => {
    const fallback = spare.length ? spare[i % spare.length] : null;
    const src = block.image ?? fallback?.src ?? null;
    return { ...block, image: src ? { src, alt: fallback?.alt || `${displayName}: ${block.title.replace(/[.!?]$/, "")}` } : null };
  });
  const prices = product.variations.length ? product.variations.map((v) => v.priceCents) : [product.priceCents];
  const intro = product.content.intro;

  return (
    <>
      <ProductJsonLd name={displayName} description={intro || family.tagline} image={product.images[0]?.src ?? null} path={`/product/${product.slug}`} lowCents={Math.min(...prices)} highCents={Math.max(...prices)} />
      <div className="shell pt-4 lg:pt-6">
        <Breadcrumb items={[{ href: `/${category.slug}`, label: category.title }, ...(type ? [{ href: `/${category.slug}/${type.slug}`, label: type.title.replace(/ hoeslakens$/, "") }] : []), { label: displayName }]} />
      </div>
      <div className="shell grid gap-6 pt-4 lg:grid-cols-[55fr_45fr] lg:gap-14 lg:pt-6">
        <div className="-mx-4 sm:mx-0">
          <Gallery images={product.images} title={displayName} />
        </div>
        <div className="grid content-start gap-6">
          <div>
            <StoreReviews customers className="mb-3" />
            <Heading as="h1" className="font-display text-[2.25rem] leading-[1.08] lg:text-5xl">{family.title}</Heading>
            <p className="mt-3 text-lg text-muted">{family.tagline}</p>
          </div>
          <ProductPurchase
            product={{
              id: product.id,
              slug: product.slug,
              type: product.type,
              priceCents: product.priceCents,
              regularPriceCents: product.regularPriceCents,
              stockStatus: product.stockStatus,
              variations: product.variations,
              displayName,
              color: member.color,
              image: product.images[0]?.src ?? null,
            }}
            colorSlot={<ColorLinks swatches={swatches} currentId={product.id} />}
          />
          <ul className="grid gap-2.5">
            {family.highlights.map((h) => (
              <li key={h} className="flex gap-3"><CheckIcon className="mt-1 h-5 w-5 shrink-0 text-ok" />{h}</li>
            ))}
          </ul>
          <HelpBox topic={`de ${displayName}`} />
          <div className="border-t border-line">
            {intro && (
              <Accordion title="Over dit product" open>
                <p>{intro}</p>
                {family.includes && <p className="mt-3"><span className="font-bold text-ink">In de verpakking:</span> {family.includes}</p>}
              </Accordion>
            )}
            {product.specs.length > 0 && (
              <Accordion title="Specificaties">
                <SpecList rows={product.specs} />
              </Accordion>
            )}
            {product.content.details.map((section) => (
              <DetailAccordion key={section.title} section={section} />
            ))}
            <ReviewsAccordion />
          </div>
        </div>
      </div>
      <Story blocks={story} />
      <StoreVisit compact />
      <Faq items={[...CATEGORY_FAQ[family.category], ...SHARED_FAQ]} />
      {related.length > 0 && (
        <section aria-labelledby="meer" className="shell mt-16 lg:mt-28">
          <Heading as="h2" id="meer" className="font-display text-3xl">Andere klanten bekijken ook</Heading>
          <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
            {related.map((v) => (
              <li key={v.family.slug}><FamilyCard view={v} /></li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
