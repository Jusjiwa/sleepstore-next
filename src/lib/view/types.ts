// Wat de schermen nodig hebben, los van hoe de winkel het levert. Alles hier is klaar om te tonen.
import type { CartLine } from "@/lib/cart";

export interface Beeld {
  src: string;
  breedte: number;
  hoogte: number;
  /** Leeg als de naam er al naast staat: dan is het beeld versiering. */
  alt: string;
  /** Eigen uitsnede voor een vierkante tegel (telefoon). Zonder dit wordt het midden van src getoond. */
  vierkant?: string;
}

export interface Kleur {
  naam: string;
  hex: string;
  uitverkocht?: boolean;
}

export interface Maatkeuze {
  /** "180 × 200, King" */
  naam: string;
  /** De regel die in de mand gaat; de prijs in de lijst komt hier ook uit. */
  regel: CartLine;
  uitverkocht?: boolean;
}

export interface CardProduct {
  /** Uniek binnen een rij. Gelijk aan de slug van het product in de winkel, als het daar bestaat. */
  slug: string;
  naam: string;
  /** Korte regel onder de naam. */
  regel?: string;
  href: string;
  /** Hele dollarcenten. null: de winkel heeft (nog) geen prijs voor dit product. */
  prijsUsdCents: number | null;
  /** Hele SRD, omgerekend met de koers van de winkel. */
  prijsSrd: number | null;
  /** null: er is nog geen foto. De kaart toont dan een gemarkeerd leeg vak. */
  beeld: Beeld | null;
  /** "nalevering": te bestellen maar niet op voorraad. Daarvoor is geen regel getekend, dus de kaart zegt niets. */
  voorraad: "op-voorraad" | "bijna-uitverkocht" | "uitverkocht" | "nalevering";
  kleuren: Kleur[];
  /**
   * De regel voor de winkelmand als het product direct in de mand kan (geen maat of kleur meer te kiezen).
   * null: het mandje op de kaart gaat naar de productpagina, daar kies je eerst.
   */
  mandregel: CartLine | null;
  /** "notConfigured": ontwerpgegevens, staat nog niet in WooCommerce. De kaart zegt dat erbij. */
  status?: "te-koop" | "notConfigured";
  /** Alleen nog een maat te kiezen: dan opent het mandje "Kies je maat" in plaats van de productpagina. */
  maten?: Maatkeuze[];
}

export interface Recensie {
  naam: string;
  /** Waar de recensie staat, met maand en jaar: "Facebook, december 2026". */
  bron: string;
  tekst: string;
}

export interface VraagAntwoord {
  vraag: string;
  /** null: er is nog geen goedgekeurde tekst. */
  antwoord: string | null;
}

/** Een foto in de galerij. Met maten volgt de grote foto op desktop zijn eigen verhouding. */
export interface Foto {
  src: string;
  alt: string;
  breedte?: number;
  hoogte?: number;
  /** Product los op een effen achtergrond: helemaal in beeld in plaats van bijgesneden. */
  vrijstaand?: boolean;
}

export interface FilmInGalerij {
  src: string;
  poster: string;
  titel: string;
}

/** Iconen die een product mag kiezen; de tekening staat in components/product/ProductPunten.tsx. */
export type IcoonNaam = "houding" | "lagen" | "wind" | "hoogte" | "wolk" | "bloem" | "veer" | "sneeuw" | "hart" | "pakket" | "maat" | "rekt" | "kroon" | "cadeau" | "biljet" | "datum" | "druppels" | "glans" | "tijd";

export interface ProductPunt {
  icoon: IcoonNaam;
  tekst: string;
}
