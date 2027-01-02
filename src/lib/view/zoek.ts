// Zoeken tijdens het typen: dezelfde regels als lib/catalog/search.ts (dat de catalogus gebruikt en op de server blijft),
// zonder de hele winkelstructuur naar de browser te sturen. Getest in tests/zoek.test.ts.
import type { Beeld } from "./types";

export interface ZoekProduct {
  naam: string;
  /** Waarop het te vinden is: naam, categorie, soort en kleuren. */
  tekst: string;
  href: string;
  beeld: Beeld | null;
  srd: number | null;
  uitverkocht: boolean;
}
export interface ZoekCategorie {
  naam: string;
  href: string;
  /** Met beeld hoort hij bij de zes categorieën die er staan zolang er niets getypt is. */
  beeld?: Beeld;
}
export interface ZoekBron {
  producten: ZoekProduct[];
  categorieen: ZoekCategorie[];
}

const gewoon = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ");
const woorden = (vraag: string) => gewoon(vraag).split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/(en|s)$/, ""));

/** null zolang er niets te zoeken valt (leeg of één letter). Te koop staat vooraan. */
export function zoek(bron: ZoekBron, vraag: string): ZoekBron | null {
  const delen = woorden(vraag);
  if (delen.length === 0) return null;
  const past = (tekst: string) => delen.every((d) => gewoon(tekst).includes(d));
  return {
    producten: bron.producten.filter((p) => past(`${p.naam} ${p.tekst}`)).sort((a, b) => Number(a.uitverkocht) - Number(b.uitverkocht)),
    categorieen: bron.categorieen.filter((c) => past(c.naam)),
  };
}
