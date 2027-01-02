// Inhoud van het megamenu, het telefoonmenu en de footer. Uitverkochte producten staan er niet in.
import "server-only";
import { KLEINE_TEGELS, TEGELS, sierkussenTegel } from "./beelden";
import { LINKS } from "./links";
import { teKoop } from "./producten";
import type { Beeld } from "./types";
import { TOON_SIERKUSSENS } from "./zichtbaar";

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

type Bron = MenuRij | (Omit<MenuRij, "href"> & { id: number });

const MEER = [
  { naam: "Hoeslakens", href: LINKS.hoeslakens, beeld: TEGELS.hoeslakens },
  { naam: "Dekbedovertrekken", href: LINKS.dekbedovertrekken, beeld: TEGELS.dekbedovertrekken },
  { naam: "Kussenslopen", href: LINKS.kussenslopen, beeld: TEGELS.kussenslopen },
];

const PUNTEN: (Omit<MenuPunt, "rijen"> & { rijen: Bron[] })[] = [
  {
    id: "kussens",
    naam: "Kussens",
    href: LINKS.hoofdkussens,
    rijen: [
      { id: 23161, naam: "OrthiFlex Pillow", regel: "Drie lagen die je zelf aanpast", beeld: TEGELS.orthiflex },
      { id: 23160, naam: "Hotel Verenkussen", regel: "Zachte buitenkant, stevige kern", beeld: TEGELS.hotelVeren },
      { id: 19021, naam: "Memory Foam Pillow", regel: "Past zich aan je houding aan", beeld: TEGELS.memoryFoam },
      { naam: "Shop hoofdkussens", href: LINKS.hoofdkussens },
      { id: 23162, naam: "3D Sense Pillow", regel: "Katoen met ventilatieband", beeld: TEGELS.senseKussen },
      { naam: "Shop sierkussens", href: LINKS.sierkussens, beeld: sierkussenTegel("terracotta") },
    ],
    foto: { src: "/ontwerp/menu-kussens.webp", breedte: 472, hoogte: 592, alt: "" },
    telefoon: [
      { naam: "Hoofdkussens", href: LINKS.hoofdkussens },
      { naam: "Sierkussens", href: LINKS.sierkussens },
    ],
  },
  {
    id: "lakensets",
    naam: "Lakensets",
    href: LINKS.lakensets,
    rijen: [
      { id: 20559, naam: "Desert Brown", beeld: KLEINE_TEGELS.desertBrown },
      { id: 19057, naam: "Cloud White", beeld: KLEINE_TEGELS.cloudWhite },
      { id: 20518, naam: "Ocean Teal", beeld: KLEINE_TEGELS.oceanTeal },
      { naam: "Shop lakensets", href: LINKS.lakensets },
    ],
    foto: { src: "/ontwerp/menu-lakensets.webp", breedte: 774, hoogte: 384, alt: "" },
    telefoon: [],
  },
  {
    id: "dekbedden",
    naam: "Dekbedden",
    href: LINKS.dekbedden,
    rijen: [
      { id: 20584, naam: "Cooling Dekbed", beeld: TEGELS.coolingDekbed },
      { id: 23163, naam: "Deluxe Katoen Percale Dekbedset", beeld: KLEINE_TEGELS.percaleDekbedset },
      { id: 5872, naam: "Bamboe Touch Dekbed", beeld: KLEINE_TEGELS.bamboeTouch },
      { naam: "Shop dekbedden", href: LINKS.dekbedden },
    ],
    foto: { src: "/ontwerp/menu-dekbedden.webp", breedte: 774, hoogte: 384, alt: "" },
    telefoon: [],
  },
  { id: "meer-beddengoed", naam: "Meer beddengoed", href: LINKS.hoeslakens, rijen: MEER, telefoon: MEER.map(({ naam, href }) => ({ naam, href })) },
  { id: "gift-vouchers", naam: "Gift vouchers", href: LINKS.giftVouchers, rijen: [], telefoon: [] },
];

export async function menuPunten(): Promise<MenuPunt[]> {
  const producten = await teKoop();
  const zichtbaar = (r: { href: string }) => TOON_SIERKUSSENS || r.href !== LINKS.sierkussens;
  return PUNTEN.map((punt) => ({
    ...punt,
    telefoon: punt.telefoon.filter(zichtbaar),
    rijen: punt.rijen.flatMap((r): MenuRij[] => {
      if (!("id" in r)) return zichtbaar(r) ? [r] : [];
      const p = producten.get(r.id);
      return p ? [{ naam: r.naam, regel: r.regel, beeld: r.beeld, href: `/product/${p.slug}` }] : [];
    }),
  }));
}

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
