import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/config/structure";
import { SITE } from "@/config/site";
import { allProductSlugs } from "@/lib/catalog";
import { PAGINAS } from "@/lib/view/paginas";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = (p: string) => `${SITE.url}${p}`;
  return [
    { url: u("/"), priority: 1 },
    ...CATEGORIES.flatMap((c) => [{ url: u(`/${c.slug}`), priority: 0.8 }, ...(c.types ?? []).map((t) => ({ url: u(`/${c.slug}/${t.slug}`), priority: 0.7 }))]),
    ...(await allProductSlugs()).map((s) => ({ url: u(`/product/${s}`), priority: 0.6 })),
    ...Object.values(PAGINAS).map(({ pad }) => ({ url: u(pad), priority: 0.4 })),
  ];
}
