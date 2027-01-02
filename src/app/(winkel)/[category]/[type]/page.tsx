import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategory } from "@/config/structure";
import { CategoryView } from "@/components/shop/CategoryView";

/** Een onbekend adres wacht op de hele pagina, zodat het meteen een echte 404 is en niet eerst een 200. */
export const ensureStatic = "navigation";

export function generateStaticParams() {
  return CATEGORIES.flatMap((c) => (c.types ?? []).map((t) => ({ category: c.slug, type: t.slug })));
}

async function resolve(params: PageProps<"/[category]/[type]">["params"]) {
  const p = await params;
  const category = getCategory(p.category);
  const type = category?.types?.find((t) => t.slug === p.type);
  return category && type ? { category, type } : null;
}

export async function generateMetadata({ params }: PageProps<"/[category]/[type]">): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return { title: "Deze pagina bestaat niet" };
  return { title: `${r.type.title} kopen in Paramaribo`, description: r.type.intro, alternates: { canonical: `/${r.category.slug}/${r.type.slug}` } };
}

export default async function TypePage({ params }: PageProps<"/[category]/[type]">) {
  const r = await resolve(params);
  if (!r) notFound();
  return <CategoryView category={r.category} type={r.type} />;
}
