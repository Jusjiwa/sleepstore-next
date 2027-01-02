import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { ALLOW_INDEXING } from "@/lib/flags";

export default function robots(): MetadataRoute.Robots {
  if (!ALLOW_INDEXING) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/account", "/bestelling", "/betalen", "/afrekenen", "/api", "/ontwikkel", "/zoeken"] }, sitemap: `${SITE.url}/sitemap.xml` };
}
