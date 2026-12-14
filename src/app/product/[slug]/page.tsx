// Productpagina: links de foto's, rechts alles om te kiezen en te bestellen. Daaronder uitleg en andere producten.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allProductSlugs, familyViews, productPage } from "@/lib/catalog";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { Breadcrumb } from "@/components/shop/Breadcrumb";
import { ColorLinks } from "@/components/shop/ColorLinks";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { Gallery } from "@/components/shop/Gallery";
import { ProductPurchase } from "@/components/shop/ProductPurchase";
import { StoreBlock } from "@/components/shop/StoreBlock";
import { CardIcon, CheckIcon, PinIcon, WhatsAppIcon, WHATSAPP_GREEN } from "@/components/Icons";
import { Heading } from "@/components/Heading";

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
    description: `${data.family.tagline} Gratis ophalen in Hermitage Mall of zaterdag bezorgd in Paramaribo.`,
    alternates: { canonical: `/product/${data.product.slug}` },
    openGraph: img ? { images: [{ url: img.src }] } : undefined,
  };
}

function Accordion({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-line">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-2xl font-normal transition-transform group-open:rotate-45">+</span>
      </summary>
      <div className="pb-6 text-lg text-muted">{children}</div>
    </details>
  );
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const data = await productPage((await params).slug);
  if (!data) notFound();
  const { product, family, category, member, swatches } = data;
  const type = category.types?.find((t) => t.slug === family.type);
  const related = (await familyViews((f) => f.category === family.category && f.slug !== family.slug)).slice(0, 4);
  const displayName = member.color ? `${family.title} ${member.color}` : family.title;

  return (
    <>
      <div className="shell pt-4 lg:pt-6">
        <Breadcrumb items={[{ href: `/${category.slug}`, label: category.title }, ...(type ? [{ href: `/${category.slug}/${type.slug}`, label: type.title.replace(/ hoeslakens$/, "") }] : []), { label: displayName }]} />
      </div>
      <div className="shell grid gap-6 pt-4 lg:grid-cols-[55fr_45fr] lg:gap-14 lg:pt-6">
        <div className="-mx-4 sm:mx-0">
          <Gallery images={product.images} title={displayName} />
        </div>
        <div className="grid content-start gap-6">
          <div>
            <p className="text-muted">{type?.title ?? category.title}</p>
            <Heading as="h1" className="mt-1 font-display text-[2.25rem] leading-[1.08] lg:text-5xl">{family.title}</Heading>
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
          <ul className="grid gap-2.5 text-lg">
            {family.highlights.map((h) => (
              <li key={h} className="flex gap-3"><CheckIcon className="mt-1 h-5 w-5 shrink-0 text-ok" />{h}</li>
            ))}
          </ul>
          <ul className="grid gap-3 rounded-2xl bg-sand p-5 text-base">
            <li className="flex gap-3"><PinIcon className="mt-0.5 h-5 w-5 shrink-0" />Gratis ophalen in Hermitage Mall, of zaterdag bezorgd in Paramaribo</li>
            <li className="flex gap-3"><CardIcon className="mt-0.5 h-5 w-5 shrink-0" />Betalen per bankoverschrijving naar DSB, in SRD, USD of EUR</li>
            <li>
              <a href={whatsappHelpUrl(`de ${displayName}`)} className="flex gap-3 font-semibold underline-offset-4 hover:underline">
                <WhatsAppIcon className={`h-5 w-5 ${WHATSAPP_GREEN}`} />Vraag? Stuur ons een WhatsApp
              </a>
            </li>
          </ul>
          <div className="border-t border-line">
            <Accordion title="Over dit product" open>
              {product.shortDescription ? <p>{product.shortDescription}</p> : <p>{family.tagline}</p>}
              {family.includes && <p className="mt-3"><span className="font-semibold text-ink">In de verpakking:</span> {family.includes}</p>}
            </Accordion>
            <Accordion title="Ophalen en bezorgen">
              <p>Ophalen is gratis in onze winkel: {SITE.address.line1} ({SITE.address.line2}), {SITE.address.city}. {SITE.hours}.</p>
              <p className="mt-3">Bezorgen doen we alleen op zaterdag en alleen binnen Paramaribo. De kosten zie je voordat je bestelt.</p>
            </Accordion>
            <Accordion title="Betalen">
              <p>Na je bestelling maak je het bedrag over naar onze DSB rekening. Je bestelling is pas definitief als je betaling binnen is. Stuur je betaalbewijs via WhatsApp, dan gaat het sneller.</p>
            </Accordion>
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section aria-labelledby="meer" className="shell pt-16 lg:pt-24">
          <Heading as="h2" id="meer" className="font-display text-3xl lg:text-4xl">Meer {category.title.toLowerCase()}</Heading>
          <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 lg:grid-cols-4">
            {related.map((v) => (
              <li key={v.family.slug}><FamilyCard view={v} /></li>
            ))}
          </ul>
        </section>
      )}
      <StoreBlock />
    </>
  );
}
