// De zoekregels van de winkel, voor het typen in de browser en voor /zoeken op de server. Geen zoekdienst nodig. Dit bestand
// gaat naar de browser: importeer hier niets uit de catalogus. Getest in tests/zoek.test.ts.
import type { Beeld } from "./types";

export interface ZoekProduct {
  naam: string;
  /** Waarop het te vinden is naast de naam en de categorie: regel, soort en kleuren. */
  tekst: string;
  categorie?: string;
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
const los = (s: string) => gewoon(s).split(/\s+/).filter(Boolean);
/** Meervoud en spelling: "hoeslakens" vindt "hoeslaken", "percal" vindt "percale". Van "kusen" blijft geen "kus" over. */
const stam = (w: string) => w.replace(/(?<=.{4})en$|(?<=.{3})s$/, "");
const woorden = (vraag: string) => los(vraag).filter((w) => w.length > 1);

/** Hooguit één letter te veel, te weinig, anders of omgedraaid? */
function bijnaGelijk(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const rest = (x: string, y: string) => x.slice(i) === y.slice(i);
  return rest(a, b) || a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
const AFWIJKING = [0, 1, -1];
/** Vanaf vier letters mag er één typefout in: "hoofdkusen" eindigt op "kusen", "kusensloop" begint ermee. */
const eindigtBijna = (d: string, tekst: string) => d.length >= 4 && los(tekst).some((w) => [w, stam(w)].some((x) => AFWIJKING.some((n) => bijnaGelijk(d, x.slice(-(d.length + n))))));
const begintBijna = (d: string, tekst: string) => d.length >= 4 && los(tekst).some((w) => AFWIJKING.some((n) => bijnaGelijk(d, w.slice(0, d.length + n))));

interface Vindbaar {
  naam: string;
  categorie?: string;
  tekst?: string;
  uitverkocht?: boolean;
}
/**
 * Waar past dit woord? 0: de naam is zoiets ("Verenkussen" bij "kussen"), 1: de categorie is zoiets ("Hoofdkussens"), 2: het staat
 * ergens in de naam ("Kussensloop"), 3: in de rest. null: nergens.
 */
function rang(woord: string, p: Vindbaar, typefout: boolean): number | null {
  const d = stam(woord);
  const isZoiets = new RegExp(`${d}(d?en|e?n?s)?( |$)`);
  const is = (t = "") => isZoiets.test(gewoon(t)) || (typefout && eindigtBijna(woord, t));
  const bevat = (t = "") => gewoon(t).includes(d) || (typefout && begintBijna(woord, t));
  return is(p.naam) ? 0 : is(p.categorie) ? 1 : bevat(p.naam) ? 2 : bevat(p.categorie) || bevat(p.tekst) || (typefout && is(p.tekst)) ? 3 : null;
}

/**
 * Wat bij de vraag past, het beste eerst en uitverkocht achteraan. Alleen als er niets precies past telt ook een woord met één
 * typefout. null zolang er niets te zoeken valt (leeg of één letter).
 */
export function vind<T>(alles: T[], vraag: string, lees: (t: T) => Vindbaar): T[] | null {
  const delen = woorden(vraag);
  if (delen.length === 0) return null;
  const ronde = (typefout: boolean) =>
    alles
      .flatMap((t) => {
        const p = lees(t);
        const rangen = delen.map((d) => rang(d, p, typefout));
        return rangen.every((r) => r !== null) ? [{ t, uit: Number(!!p.uitverkocht), rang: Math.max(...rangen) }] : [];
      })
      .sort((a, b) => a.uit - b.uit || a.rang - b.rang)
      .map(({ t }) => t);
  const precies = ronde(false);
  return precies.length > 0 ? precies : ronde(true);
}

/** null zolang er niets te zoeken valt. */
export function zoek(bron: ZoekBron, vraag: string): ZoekBron | null {
  const producten = vind(bron.producten, vraag, (p) => p);
  const categorieen = vind(bron.categorieen, vraag, (c) => c);
  return producten && categorieen && { producten, categorieen };
}
