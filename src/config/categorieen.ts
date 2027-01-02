// De categorieën van de winkel zoals in Paper (megamenu en categoriepagina's), met de hand vastgelegd. Gift vouchers heeft geen
// categoriepagina: het menu gaat direct naar het product.
import type { CategorieSlug } from "./structure";

export type Menugroep = "kussens" | "lakensets" | "dekbedden" | "meer-beddengoed" | "gift-vouchers";

export interface Categorie {
  slug: CategorieSlug;
  naam: string;
  href: string;
  /** Onder welk punt van het megamenu hij hangt. null: staat niet in het menu. */
  menu: Menugroep | null;
  /** false: bestaat in de huidige winkel maar is niet getekend in Paper. */
  inOntwerp: boolean;
  /** Alleen Hoeslakens heeft filters (maat, kleur en stof). */
  filters: boolean;
}

const c = (slug: CategorieSlug, naam: string, menu: Menugroep | null, extra: Partial<Categorie> = {}): Categorie => ({ slug, naam, href: `/${slug}`, menu, inOntwerp: true, filters: false, ...extra });

export const CATEGORIEEN: Categorie[] = [
  c("hoofdkussens", "Hoofdkussens", "kussens"),
  c("sierkussens", "Sierkussens", "kussens"),
  c("lakensets", "Lakensets", "lakensets"),
  c("dekbedden", "Dekbedden", "dekbedden"),
  c("hoeslakens", "Hoeslakens", "meer-beddengoed", { filters: true }),
  c("dekbedovertrekken", "Dekbedovertrekken", "meer-beddengoed"),
  c("kussenslopen", "Kussenslopen", "meer-beddengoed"),
  c("oplegmatrassen", "Oplegmatrassen", null, { inOntwerp: false }),
  c("bad-en-beauty", "Bad en beauty", null, { inOntwerp: false }),
];

export const MENUGROEPEN: { id: Menugroep; naam: string; href: string }[] = [
  { id: "kussens", naam: "Kussens", href: "/hoofdkussens" },
  { id: "lakensets", naam: "Lakensets", href: "/lakensets" },
  { id: "dekbedden", naam: "Dekbedden", href: "/dekbedden" },
  { id: "meer-beddengoed", naam: "Meer beddengoed", href: "/hoeslakens" },
  { id: "gift-vouchers", naam: "Gift vouchers", href: "/product/gift-vouchers" },
];

export const categorie = (slug: string) => CATEGORIEEN.find((x) => x.slug === slug);

/** Volgorde van de kleuren in het filter van Hoeslakens (Paper). Een kleur die er niet bij staat komt erachter. */
export const FILTERKLEUREN = ["Wit", "Grijs", "Bruin", "Blauw", "Groen", "Roze", "Rood", "Paars"] as const;
/** Kleurnamen die in het filter onder een gewone kleur vallen. */
export const KLEURGROEP: Record<string, string> = { "Pastel Blauw": "Blauw", Donkergroen: "Groen" };
