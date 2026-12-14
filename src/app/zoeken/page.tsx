import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CATEGORIES } from "@/config/structure";
import { familyViews } from "@/lib/catalog";
import { matches } from "@/lib/catalog/search";
import { Heading } from "@/components/Heading";
import { FamilyCard } from "@/components/shop/FamilyCard";
import { SearchBar } from "@/components/layout/SearchBar";

export const metadata: Metadata = { title: "Zoeken", robots: { index: false, follow: true } };

async function Results({ searchParams }: Pick<PageProps<"/zoeken">, "searchParams">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.slice(0, 80) : "";
  const views = query ? await familyViews((f) => matches(f, query)) : [];
  return (
    <>
      <SearchBar defaultValue={query} className="mt-6 max-w-xl" />
      {query && <p className="mt-6 text-lg text-muted">{views.length === 0 ? `Niets gevonden voor "${query}".` : `${views.length} ${views.length === 1 ? "product" : "producten"} voor "${query}"`}</p>}
      {views.length > 0 ? (
        <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
          {views.map((v) => (
            <li key={v.family.slug}><FamilyCard view={v} /></li>
          ))}
        </ul>
      ) : (
        <div className="mt-8">
          <p className="text-lg">Bekijk een categorie:</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <li key={c.slug}><Link href={`/${c.slug}`} className="flex h-12 items-center rounded-full border border-edge px-5 text-lg hover:border-ink">{c.title}</Link></li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export default function SearchPage({ searchParams }: PageProps<"/zoeken">) {
  return (
    <div className="shell pb-20 pt-6 lg:pt-10">
      <Heading as="h1" className="font-display text-4xl lg:text-5xl">Zoeken</Heading>
      <Suspense fallback={<SearchBar className="mt-6 max-w-xl" />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
