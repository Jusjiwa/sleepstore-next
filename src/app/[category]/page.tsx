import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CATEGORIES, getCategory } from "@/config/structure";
import { CategoryView } from "@/components/shop/CategoryView";

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[category]">): Promise<Metadata> {
  const c = getCategory((await params).category);
  if (!c) return {};
  return { title: `${c.title} kopen in Paramaribo`, description: c.intro, alternates: { canonical: `/${c.slug}` } };
}

export default async function CategoryPage({ params }: PageProps<"/[category]">) {
  const category = getCategory((await params).category);
  if (!category) notFound();
  return <CategoryView category={category} />;
}
