// Categoriepagina en soortpagina (bijvoorbeeld /hoeslakens/jersey) delen deze opbouw: kop, uitleg, soortknoppen, raster.
import Link from "next/link";
import type { Category, TypeDef } from "@/config/structure";
import { familyViews } from "@/lib/catalog";
import { Breadcrumb } from "./Breadcrumb";
import { FamilyCard } from "./FamilyCard";
import { StoreBlock } from "./StoreBlock";
import { Heading } from "@/components/Heading";

export async function CategoryView({ category, type }: { category: Category; type?: TypeDef }) {
  const views = await familyViews((f) => f.category === category.slug && (!type || f.type === type.slug));
  const title = type?.title ?? category.title;
  return (
    <>
      <div className="shell pt-5 lg:pt-8">
        <Breadcrumb items={type ? [{ href: `/${category.slug}`, label: category.title }, { label: type.title }] : [{ label: category.title }]} />
        <Heading as="h1" className="mt-5 font-display text-[2.5rem] leading-[1.05] sm:text-5xl lg:text-6xl">{title}</Heading>
        <p className="mt-3 max-w-2xl text-lg text-muted lg:text-xl">{type?.intro ?? category.intro}</p>
        {category.types && (
          <nav aria-label={`Soorten ${category.title.toLowerCase()}`} className="scrollbar-none -mx-4 mt-6 overflow-x-auto px-4">
            <ul className="flex gap-2">
              <li>
                <Link href={`/${category.slug}`} aria-current={!type ? "page" : undefined} className={`flex h-12 items-center whitespace-nowrap rounded-full border px-5 text-lg ${!type ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"}`}>
                  Alles
                </Link>
              </li>
              {category.types.map((t) => (
                <li key={t.slug}>
                  <Link href={`/${category.slug}/${t.slug}`} aria-current={type?.slug === t.slug ? "page" : undefined} className={`flex h-12 items-center whitespace-nowrap rounded-full border px-5 text-lg ${type?.slug === t.slug ? "border-ink bg-ink text-paper" : "border-edge hover:border-ink"}`}>
                    {t.title.replace(/ hoeslakens$/, "")}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
      <section className="shell pb-6 pt-8" aria-label={title}>
        <p className="mb-5 text-muted">{views.length === 1 ? "1 product" : `${views.length} producten`}</p>
        <ul className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
          {views.map((v, i) => (
            <li key={v.family.slug}><FamilyCard view={v} priority={i < 2} /></li>
          ))}
        </ul>
      </section>
      <StoreBlock />
    </>
  );
}
