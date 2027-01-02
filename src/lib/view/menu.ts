// Inhoud van het megamenu, het telefoonmenu en de footer. Uitverkochte producten staan er niet in.
import "server-only";
import { CATEGORIEEN, MENUGROEPEN, type Menugroep } from "@/config/categorieen";
import type { CategorieSlug } from "@/config/structure";
import { winkel } from "@/lib/catalog";
import { kaartVanSlug, type WinkelProduct } from "@/lib/catalog/winkel";
import { productbeeld, TEGELS } from "./beelden";
import { LINKS } from "./links";
import { korteRegel } from "./producten";
import type { Beeld } from "./types";

export interface MenuRij {
  naam: string;
  regel?: string;
  href: string;
  /** Zonder beeld toont de tegel het gele rondje met de pijl. */
  beeld?: Beeld;
}
export interface MenuPunt {
  id: string;
  naam: string;
  href: string;
  rijen: MenuRij[];
  /** Foto rechts: hoog bij drie rijen, breed bij twee. */
  foto?: Beeld;
  /** Onderliggende regels in het telefoonmenu. Leeg: de regel is zelf een link. */
  telefoon: { naam: string; href: string }[];
}

/** Een product op slug, of een vaste rij naar een categorie. `naam`: korter dan in de winkel. */
type Bron = MenuRij | { slug: string; naam?: string };

const groep = (id: Menugroep) => MENUGROEPEN.find((g) => g.id === id)!;

const TEGEL_PER_CATEGORIE: Partial<Record<CategorieSlug, Beeld>> = { hoeslakens: TEGELS.hoeslakens, dekbedovertrekken: TEGELS.dekbedovertrekken, kussenslopen: TEGELS.kussenslopen };
const MEER = CATEGORIEEN.filter((c) => c.menu === "meer-beddengoed").map(({ slug, naam, href }) => ({ naam, href, beeld: TEGEL_PER_CATEGORIE[slug] }));

const PUNTEN: (Omit<MenuPunt, "rijen"> & { rijen: Bron[] })[] = [
  {
    ...groep("kussens"),
    rijen: [
      { slug: "cryotex-orthiflex-pillow" },
      { slug: "hotel-verenkussen" },
      { slug: "cryotex-cooling-pillow" },
      { naam: "Shop hoofdkussens", href: LINKS.hoofdkussens },
      { slug: "3d-sense-cotton-pillow" },
      { naam: "Shop sierkussens", href: LINKS.sierkussens, beeld: productbeeld("sierkussen-terracotta") },
    ],
    foto: { src: "/ontwerp/menu-kussens.webp", breedte: 472, hoogte: 592, alt: "" },
    telefoon: CATEGORIEEN.filter((c) => c.menu === "kussens").map(({ naam, href }) => ({ naam, href })),
  },
  {
    ...groep("lakensets"),
    rijen: [
      { slug: "signature-4-delige-beddengoedset-desert-brown", naam: "Desert Brown" },
      { slug: "4-delige-beddengoedset-bamboe-katoen-cloud-white", naam: "Cloud White" },
      { slug: "signature-4-delige-beddengoedset-ocean-teal", naam: "Ocean Teal" },
      { naam: "Shop lakensets", href: LINKS.lakensets },
    ],
    foto: { src: "/ontwerp/menu-lakensets.webp", breedte: 774, hoogte: 384, alt: "" },
    telefoon: [],
  },
  {
    ...groep("dekbedden"),
    rijen: [{ slug: "cryotex-cooling-comforter" }, { slug: "deluxe-katoen-percale-dekbedset" }, { slug: "dekbed-bamboe-touch" }, { naam: "Shop dekbedden", href: LINKS.dekbedden }],
    foto: { src: "/ontwerp/menu-dekbedden.webp", breedte: 774, hoogte: 384, alt: "" },
    telefoon: [],
  },
  { ...groep("meer-beddengoed"), rijen: MEER, telefoon: MEER.map(({ naam, href }) => ({ naam, href })) },
  { ...groep("gift-vouchers"), rijen: [], telefoon: [] },
];

/** Uitverkochte producten staan niet in het menu, en sierkussens alleen als de winkel ze heeft. */
export function menuVan(w: WinkelProduct[]): MenuPunt[] {
  const sier = w.some((p) => p.categorie === "sierkussens");
  const zichtbaar = (r: { href: string }) => sier || r.href !== LINKS.sierkussens;
  return PUNTEN.map((punt) => ({
    ...punt,
    telefoon: punt.telefoon.filter(zichtbaar),
    rijen: punt.rijen.flatMap((r): MenuRij[] => {
      if (!("slug" in r)) return zichtbaar(r) ? [r] : [];
      const k = kaartVanSlug(w, r.slug);
      return k && k.voorraad !== "uitverkocht" ? [{ naam: r.naam ?? k.naam, regel: korteRegel(k), beeld: productbeeld(r.slug, "klein"), href: k.href }] : [];
    }),
  }));
}
export const menuPunten = async (): Promise<MenuPunt[]> => menuVan(await winkel());

export const FOOTER_KOLOMMEN: { kop: string; links: { naam: string; href: string }[] }[] = [
  {
    kop: "Winkel",
    links: [
      { naam: "Kussens", href: LINKS.hoofdkussens },
      { naam: "Lakensets", href: LINKS.lakensets },
      { naam: "Dekbedden", href: LINKS.dekbedden },
      { naam: "Gift vouchers", href: LINKS.giftVouchers },
      { naam: "Mijn account", href: LINKS.account },
    ],
  },
  { kop: "Meer beddengoed", links: MEER.map(({ naam, href }) => ({ naam, href })) },
  {
    kop: "Service",
    links: [
      { naam: "Veelgestelde vragen", href: LINKS.vragen },
      { naam: "Bestellen en betalen", href: `${LINKS.vragen}#bestellen-en-betalen` },
      { naam: "Bezorgen en ophalen", href: `${LINKS.vragen}#ophalen-en-bezorgen` },
      { naam: "Ruilen en terugbrengen", href: `${LINKS.vragen}#ruilen-en-terugbrengen` },
      { naam: "Zakelijk bestellen", href: LINKS.contact },
    ],
  },
];
