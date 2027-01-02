import "server-only";
import { categorie } from "@/config/categorieen";
import { winkel } from "@/lib/catalog";
import { kaartenVan, type WinkelKaart, type WinkelProduct } from "@/lib/catalog/winkel";
import { productbeeld, TEGELS } from "./beelden";
import { LINKS } from "./links";
import type { CardProduct } from "./types";
import { vind, type ZoekBron, type ZoekCategorie } from "./zoek";

const CATEGORIEEN: ZoekCategorie[] = [
  { naam: "Hoofdkussens", href: LINKS.hoofdkussens, beeld: productbeeld("cryotex-orthiflex-pillow") },
  { naam: "Sierkussens", href: LINKS.sierkussens, beeld: productbeeld("sierkussen-terracotta") },
  { naam: "Lakensets", href: LINKS.lakensets, beeld: productbeeld("signature-4-delige-beddengoedset-desert-brown", "klein") },
  { naam: "Dekbedden", href: LINKS.dekbedden, beeld: productbeeld("cryotex-cooling-comforter") },
  { naam: "Meer beddengoed", href: LINKS.hoeslakens, beeld: TEGELS.hoeslakens },
  { naam: "Gift vouchers", href: LINKS.giftVouchers, beeld: TEGELS.giftVouchers },
  { naam: "Hoeslakens", href: LINKS.hoeslakens },
  { naam: "Dekbedovertrekken", href: LINKS.dekbedovertrekken },
  { naam: "Kussenslopen", href: LINKS.kussenslopen },
];

/** Waarop een kaart te vinden is, naast zijn naam en categorie: regel en soort, en de kleuren als die op één kaart staan. */
const zoektekst = (p: WinkelProduct, k: WinkelKaart) => [p.regel, p.filter, ...k.kleuren.map((x) => x.naam)].filter(Boolean).join(" ");

async function alles() {
  return (await winkel()).flatMap((p) => kaartenVan(p).map((kaart) => ({ kaart, naam: kaart.naam, tekst: zoektekst(p, kaart), categorie: categorie(p.categorie)?.naam, uitverkocht: kaart.voorraad === "uitverkocht" })));
}

/** Zonder sierkussens in de winkel is er ook geen categorie om naartoe te gaan. */
export async function zoekCategorieen(): Promise<ZoekCategorie[]> {
  const sier = (await winkel()).some((p) => p.categorie === "sierkussens");
  return CATEGORIEEN.filter((c) => sier || c.href !== LINKS.sierkussens);
}

/** Alles wat het zoekscherm in de browser nodig heeft. */
export async function zoekbron(): Promise<ZoekBron> {
  return {
    producten: (await alles()).map(({ kaart: k, ...rest }) => ({ ...rest, href: k.href, beeld: k.beeld, srd: k.prijsSrd })),
    categorieen: await zoekCategorieen(),
  };
}

/** De kaarten voor de pagina met zoekresultaten, te koop vooraan: zelfde regels en zelfde bron als hierboven. */
export async function zoekKaarten(vraag: string): Promise<CardProduct[]> {
  return (vind(await alles(), vraag, (p) => p) ?? []).map(({ kaart }) => ({ ...kaart, regel: undefined }));
}
