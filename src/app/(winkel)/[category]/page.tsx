import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategory } from "@/config/structure";
import { CategoryView } from "@/components/shop/CategoryView";

/** Een onbekend adres wacht op de hele pagina, zodat het meteen een echte 404 is en niet eerst een 200. */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const c = getCategory((await params).category);
  if (!c) return { title: "Deze pagina bestaat niet" };
  return { title: `${c.title} kopen in Paramaribo`, description: c.intro, alternates: { canonical: `/${c.slug}` } };
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  return <CategoryView category={category} />;
}
