// De zoekregels van de winkel, voor het typen in de browser en voor /zoeken op de server. Geen zoekdienst nodig. Dit bestand
// gaat naar de browser: importeer hier niets uit de catalogus. Getest in tests/zoek.test.ts.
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
/** Meervoud en spelling: "hoeslakens" vindt "hoeslaken", "percal" vindt "percale". */
const woorden = (vraag: string) => gewoon(vraag).split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/(en|s)$/, ""));

/** Past een tekst bij de vraag? null zolang er niets te zoeken valt (leeg of één letter). */
export function zoekregel(vraag: string): ((tekst: string) => boolean) | null {
  const delen = woorden(vraag);
  return delen.length === 0 ? null : (tekst) => delen.every((d) => gewoon(tekst).includes(d));
}

/** null zolang er niets te zoeken valt. Te koop staat vooraan. */
export function zoek(bron: ZoekBron, vraag: string): ZoekBron | null {
  const past = zoekregel(vraag);
  if (!past) return null;
  return {
    producten: bron.producten.filter((p) => past(`${p.naam} ${p.tekst}`)).sort((a, b) => Number(a.uitverkocht) - Number(b.uitverkocht)),
    categorieen: bron.categorieen.filter((c) => past(c.naam)),
  };
}
