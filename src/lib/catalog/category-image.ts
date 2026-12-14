import "server-only";
import { familyViews } from ".";
import type { CategorySlug } from "@/config/structure";

/** Eén foto per categorie: de hoofdfoto van de eerste familie die op voorraad is. */
export async function categoryImages(): Promise<Partial<Record<CategorySlug, { src: string; alt: string }>>> {
  const views = await familyViews();
  const out: Partial<Record<CategorySlug, { src: string; alt: string }>> = {};
  for (const v of views) {
    const img = v.lead.images[0];
    if (img && !out[v.family.category]) out[v.family.category] = { src: img.src, alt: v.family.title };
  }
  return out;
}
