import "server-only";
import { familyViews, type FamilyView } from "@/lib/catalog";
import { familyText, matches } from "@/lib/catalog/search";
import { KLEINE_TEGELS, sierkussenTegel, TEGELS } from "./beelden";
import { LINKS } from "./links";
import { familieKaart, sierkussens } from "./producten";
import type { CardProduct } from "./types";
import { zoek, type ZoekBron, type ZoekCategorie, type ZoekProduct } from "./zoek";

const CATEGORIEEN: ZoekCategorie[] = [
  { naam: "Hoofdkussens", href: LINKS.hoofdkussens, beeld: TEGELS.orthiflex },
  { naam: "Sierkussens", href: LINKS.sierkussens, beeld: sierkussenTegel("terracotta") },
  { naam: "Lakensets", href: LINKS.lakensets, beeld: KLEINE_TEGELS.desertBrown },
  { naam: "Dekbedden", href: LINKS.dekbedden, beeld: TEGELS.coolingDekbed },
  { naam: "Meer beddengoed", href: LINKS.hoeslakens, beeld: TEGELS.hoeslakens },
  { naam: "Gift vouchers", href: LINKS.giftVouchers, beeld: TEGELS.giftVouchers },
  { naam: "Hoeslakens", href: LINKS.hoeslakens },
  { naam: "Dekbedovertrekken", href: LINKS.dekbedovertrekken },
  { naam: "Kussenslopen", href: LINKS.kussenslopen },
];

export const zoekCategorieen = (): ZoekCategorie[] => {
  const sier = sierkussens().length > 0;
  return CATEGORIEEN.filter((c) => sier || c.href !== LINKS.sierkussens);
};

const naarZoek = (kaart: CardProduct, tekst: string): ZoekProduct => ({ naam: kaart.naam, tekst, href: kaart.href, beeld: kaart.beeld, srd: kaart.prijsSrd, uitverkocht: kaart.voorraad === "uitverkocht" });

export async function zoekbron(): Promise<ZoekBron> {
  const views: FamilyView[] = await familyViews();
  return {
    producten: [...views.map((v) => naarZoek(familieKaart(v), familyText(v.family))), ...sierkussens().map((k) => naarZoek(k, "Sierkussens"))],
    categorieen: zoekCategorieen(),
  };
}

/** De kaarten voor de pagina met zoekresultaten. */
export async function zoekKaarten(vraag: string): Promise<CardProduct[]> {
  const views = await familyViews((f) => matches(f, vraag));
  const sier = zoek({ producten: sierkussens().map((k) => naarZoek(k, "Sierkussens")), categorieen: [] }, vraag)?.producten.map((p) => p.naam) ?? [];
  return [...views.map(familieKaart), ...sierkussens().filter((k) => sier.includes(k.naam))];
}
