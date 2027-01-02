import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { winkel } from "@/lib/catalog";
import { sitemapPaden } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return sitemapPaden(await winkel()).map((pad) => ({ url: `${SITE.url}${pad}` }));
}
