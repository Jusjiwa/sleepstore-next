// Filteren en sorteren op een categoriepagina. Zuiver, getest in tests/filter.test.ts. De keuze staat in het adres, dus
// een link delen of teruggaan geeft dezelfde lijst. Alleen Hoeslakens heeft filters aan (besluit Justin); een andere
// categorie zet ze aan door FilterRaster te gebruiken in plaats van Raster.
import type { FILTERKLEUREN } from "@/config/categorieen";
import type { CardProduct } from "./types";

export interface FilterProduct {
  product: CardProduct;
  /** De knop op de telefoon waar dit product bij hoort: "Jersey". */
  soort?: string;
  /** Welke maat in welke kleur te koop is. Zo belooft maat plus kleur niets dat niet bestaat. */
  combinaties: { maat: string; kleur: string }[];
  /** Hoger is nieuwer, bijvoorbeeld het product ID. */
  nieuw?: number;
}

/** Bolletje per gewone kleur in het filter (Paper). Sleutels: FILTERKLEUREN in config/categorieen.ts. */
export const FILTERHEX: Record<(typeof FILTERKLEUREN)[number], string> = { Wit: "#F7F5F0", Grijs: "#939391", Bruin: "#7A5C48", Blauw: "#4A6FA5", Groen: "#4A7A56", Roze: "#DFA3B2", Rood: "#A92A2A", Paars: "#6B4C86" };

export const GROEPEN = ["maat", "kleur", "soort"] as const;
export type FilterGroep = (typeof GROEPEN)[number];
export type FilterKeuze = Record<FilterGroep, string[]>;

export const SORTERINGEN = [
  { waarde: "aanbevolen", naam: "Aanbevolen" },
  { waarde: "prijs-op", naam: "Prijs laag naar hoog" },
  { waarde: "prijs-af", naam: "Prijs hoog naar laag" },
  { waarde: "nieuwste", naam: "Nieuwste" },
] as const;
export type Sortering = (typeof SORTERINGEN)[number]["waarde"];

/** "160/180 × 200 cm" wordt "160-180x200", zodat het adres leesbaar blijft. */
export const adresWoord = (tekst: string): string =>
  tekst
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*cm$/, "")
    .replace(/\s*×\s*/g, "x")
    .replace(/[^a-z0-9]+/g, "-");

/** Leest het adres. Wat we niet kennen telt niet mee. */
export function leesAdres(params: URLSearchParams, opties: Record<FilterGroep, string[]>): { keuze: FilterKeuze; sortering: Sortering } {
  const groep = (g: FilterGroep) => {
    const gevraagd = (params.get(g) ?? "").split(",");
    return opties[g].filter((o) => gevraagd.includes(adresWoord(o)));
  };
  return { keuze: { maat: groep("maat"), kleur: groep("kleur"), soort: groep("soort") }, sortering: SORTERINGEN.find((s) => s.waarde === params.get("sorteer"))?.waarde ?? "aanbevolen" };
}

/** Het adres na het vraagteken, leeg als er niets gekozen is. Andere delen (utm) blijven staan. */
export function maakAdres(keuze: FilterKeuze, sortering: Sortering, huidig = new URLSearchParams()): string {
  const params = new URLSearchParams(huidig);
  for (const g of GROEPEN) {
    if (keuze[g].length) params.set(g, keuze[g].map(adresWoord).join(","));
    else params.delete(g);
  }
  if (sortering === "aanbevolen") params.delete("sorteer");
  else params.set("sorteer", sortering);
  const tekst = params.toString().replaceAll("%2C", ",");
  return tekst && `?${tekst}`;
}

/** Binnen een groep is het "of", tussen groepen "en". */
export function pasToe(lijst: FilterProduct[], keuze: FilterKeuze, sortering: Sortering): FilterProduct[] {
  const goed = lijst.filter(
    (p) =>
      (!keuze.soort.length || keuze.soort.includes(p.soort ?? "")) &&
      ((!keuze.maat.length && !keuze.kleur.length) || p.combinaties.some((c) => (!keuze.maat.length || keuze.maat.includes(c.maat)) && (!keuze.kleur.length || keuze.kleur.includes(c.kleur)))),
  );
  const prijs = (p: FilterProduct, zonder: number) => p.product.prijsSrd ?? zonder;
  if (sortering === "prijs-op") return goed.toSorted((a, b) => prijs(a, Infinity) - prijs(b, Infinity));
  if (sortering === "prijs-af") return goed.toSorted((a, b) => prijs(b, -1) - prijs(a, -1));
  if (sortering === "nieuwste") return goed.toSorted((a, b) => (b.nieuw ?? 0) - (a.nieuw ?? 0));
  return goed;
}
