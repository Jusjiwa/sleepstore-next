// Categoriepagina en soortpagina (bijvoorbeeld /hoeslakens/jersey) delen deze opbouw: een vak met kop en uitleg, de
// soorten als tegels ("Welk hoeslaken zoek je?"), het raster met de filters ernaast en onderaan een korte koopgids.
import Image from "next/image";
import Link from "next/link";
import type { Category, TypeDef } from "@/config/structure";
import { CATEGORY_GUIDE } from "@/config/guides";
import { familyViews } from "@/lib/catalog";
import { Breadcrumb } from "./Breadcrumb";
import { toCard } from "@/lib/catalog/card";
import { CategoryGrid } from "./CategoryGrid";
import { CATEGORY_FAQ, Faq, SHARED_FAQ, StoreVisit } from "./sections";
import { Heading } from "@/components/Heading";

export async function CategoryView({ category, type }: { category: Category; type?: TypeDef }) {
  const inCategory = await familyViews((f) => f.category === category.slug);
  const views = type ? inCategory.filter((v) => v.family.type === type.slug) : inCategory;
  const title = type?.title ?? category.title;
  // Sfeerfoto in het vak bovenaan: liefst een foto van een opgemaakt bed (de tweede van de galerij), anders de hoofdfoto.
  const lead = views[0]?.lead;
  const banner = lead?.images[1] ?? lead?.images[0];
  const tiles = (category.types ?? []).flatMap((t) => {
    const img = inCategory.find((v) => v.family.type === t.slug)?.lead.images[0];
    return img ? [{ type: t, img }] : [];
  });
  const guide = type ? undefined : CATEGORY_GUIDE[category.slug];
  return (
    <>
      <div className="shell pt-4 lg:pt-6">
        <Breadcrumb items={type ? [{ href: `/${category.slug}`, label: category.title }, { label: type.title }] : [{ label: category.title }]} />
        <div className="mt-3 grid overflow-hidden rounded-2xl bg-sand lg:mt-5 lg:grid-cols-[1.6fr_1fr]">
          <div className="flex flex-col justify-center px-5 py-7 sm:px-10 lg:px-12 lg:py-14">
            <Heading as="h1" className="font-display text-[2.25rem] leading-[1.08] sm:text-5xl">{title}</Heading>
            <p className="mt-3 max-w-xl text-lg text-muted">{type?.intro ?? category.intro}</p>
          </div>
          {banner && (
            <div className="relative max-lg:hidden">
              <Image src={banner.src} alt="" fill priority sizes="(min-width: 1280px) 460px, 38vw" className="object-cover" />
            </div>
          )}
        </div>
        {tiles.length > 1 && (
          <nav aria-labelledby="soorten" className="mt-4 rounded-2xl bg-sand px-5 py-6 sm:px-10 lg:flex lg:items-center lg:gap-10 lg:px-12">
            <Heading as="h2" id="soorten" className="shrink-0 text-2xl lg:w-44">
              Welk {category.singular} zoek je?
            </Heading>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4 lg:mt-0 lg:flex-1">
              {tiles.map(({ type: t, img }) => (
                <li key={t.slug}>
                  <Link href={`/${category.slug}/${t.slug}`} aria-current={type?.slug === t.slug ? "page" : undefined} className="group block text-center">
                    <span className={`card-zoom relative mx-auto block aspect-[3/2] overflow-hidden rounded-[2rem] bg-sand-deep ${type?.slug === t.slug ? "outline-2 outline-offset-2 outline-ink" : ""}`}>
                      <Image src={img.src} alt="" fill sizes="(min-width: 1024px) 190px, (min-width: 640px) 22vw, 42vw" className="object-cover" />
                    </span>
                    <span className="mt-2.5 block text-lg font-bold underline-offset-4 group-hover:underline">{t.title.replace(/ hoeslakens$/, "").replace(/^Satijnen$/, "Satijn")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <CategoryGrid cards={views.map(toCard)} label={title} />
      {guide && (
        <section aria-labelledby="koopgids" className="shell mt-14 lg:mt-20">
          <div className="rounded-2xl bg-sand px-5 py-9 sm:px-10 lg:px-12 lg:py-12">
            <Heading as="h2" id="koopgids" className="text-3xl lg:text-4xl">{guide.title}</Heading>
            <div className="mt-6 grid gap-x-10 gap-y-6 lg:grid-cols-3">
              {guide.sections.map((s) => (
                <div key={s.title}>
                  <Heading as="h3" className="text-xl">{s.title}</Heading>
                  <p className="mt-2 text-muted">{s.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
      <StoreVisit compact />
      <Faq items={[...CATEGORY_FAQ[category.slug], ...SHARED_FAQ]} />
    </>
  );
}
