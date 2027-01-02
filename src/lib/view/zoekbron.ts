import "server-only";
import { categorie } from "@/config/categorieen";
import { winkel } from "@/lib/catalog";
import { kaartenVan, type WinkelKaart, type WinkelProduct } from "@/lib/catalog/winkel";
import { productbeeld, TEGELS } from "./beelden";
import { LINKS } from "./links";
import type { CardProduct } from "./types";
import { zoekregel, type ZoekBron, type ZoekCategorie } from "./zoek";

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

/** Waarop een kaart te vinden is, naast zijn naam: regel, categorie en soort, en de kleuren als die op één kaart staan. */
const zoektekst = (p: WinkelProduct, k: WinkelKaart) => [p.regel, categorie(p.categorie)?.naam, p.filter, ...k.kleuren.map((x) => x.naam)].filter(Boolean).join(" ");

async function alles() {
  return (await winkel()).flatMap((p) => kaartenVan(p).map((kaart) => ({ kaart, tekst: zoektekst(p, kaart) })));
}

/** Zonder sierkussens in de winkel is er ook geen categorie om naartoe te gaan. */
export async function zoekCategorieen(): Promise<ZoekCategorie[]> {
  const sier = (await winkel()).some((p) => p.categorie === "sierkussens");
  return CATEGORIEEN.filter((c) => sier || c.href !== LINKS.sierkussens);
}

/** Alles wat het zoekscherm in de browser nodig heeft. */
export async function zoekbron(): Promise<ZoekBron> {
  return {
    producten: (await alles()).map(({ kaart: k, tekst }) => ({ naam: k.naam, tekst, href: k.href, beeld: k.beeld, srd: k.prijsSrd, uitverkocht: k.voorraad === "uitverkocht" })),
    categorieen: await zoekCategorieen(),
  };
}

/** De kaarten voor de pagina met zoekresultaten, te koop vooraan: zelfde regels en zelfde bron als hierboven. */
export async function zoekKaarten(vraag: string): Promise<CardProduct[]> {
  const past = zoekregel(vraag);
  if (!past) return [];
  const raak = (await alles()).filter(({ kaart, tekst }) => past(`${kaart.naam} ${tekst}`)).map(({ kaart }) => ({ ...kaart, regel: undefined }));
  return raak.sort((a, b) => Number(a.voorraad === "uitverkocht") - Number(b.voorraad === "uitverkocht"));
}
