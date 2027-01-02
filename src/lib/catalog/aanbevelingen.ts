// "Past hier goed bij" in de winkelmand: kleine kaartjes die het bed compleet maken. Pure functie: dezelfde mand geeft altijd
// dezelfde kaartjes. Alleen wat op voorraad is, nog niet in de mand ligt en de juiste maat heeft; past er niets, dan niets.
// De startlijst komt uit de bestellingen van december 2024 tot en met december 2026 (plan van 1 januari 2027). Wijzigen pas
// na toestemming van de eigenaar.
import { naarMandregel, naamMetKleur, variantHref, type Foto, type WinkelKleur, type WinkelProduct, type WinkelVariant } from "./winkel";

/** Maat in hele centimeters. "160/180 × 200 cm" past op twee breedtes, "200 × 200/220 cm" op twee lengtes. */
export interface Maat {
  breedtes: number[];
  lengtes: number[];
}

/** null bij een maat die we niet herkennen: dan bevelen we niets aan wat op maat moet kloppen. */
export function leesMaat(tekst: string | undefined): Maat | null {
  const m = /^(\d{2,3})(?:\/(\d{2,3}))?\s*[×x]\s*(\d{3})(?:\/(\d{3}))?(?!\d)/.exec((tekst ?? "").trim());
  return m ? { breedtes: [m[1], m[2]].filter(Boolean).map(Number), lengtes: [m[3], m[4]].filter(Boolean).map(Number) } : null;
}

/** Matrasbreedte naar dekbedbreedte, de bestaande maathulp (eigenaar, 16 november 2026; zie lib/size-match.ts). */
const dekbedBij = (matras: number) => (matras < 70 || matras > 220 ? null : matras < 120 ? 140 : matras < 170 ? 200 : 240);

const deelt = (a: number[], b: number[]) => a.some((x) => b.includes(x));

/** Past een maat van het ene product bij een maat van het andere? */
function past(van: Maat, soortVan: WinkelProduct["maatsoort"], naar: Maat, soortNaar: WinkelProduct["maatsoort"]): boolean {
  if (soortVan === soortNaar) return deelt(van.breedtes, naar.breedtes) && deelt(van.lengtes, naar.lengtes);
  const [matras, dekbed] = soortVan === "matras" ? [van, naar] : [naar, van];
  return matras.breedtes.some((b) => dekbed.breedtes.includes(dekbedBij(b) ?? -1));
}

/**
 * Weten we zeker welke maat het moet zijn? Van matras naar dekbed meestal wel, van dekbed naar matras nooit (bij 200 breed hoort
 * 140 of 160), en een hoeslaken van 160/180 zegt het ook niet. Bij twijfel kiest de klant zelf uit wat past.
 */
const eenduidig = (van: Maat, soortVan: WinkelProduct["maatsoort"], soortNaar: WinkelProduct["maatsoort"]) =>
  soortVan === soortNaar || (soortVan === "matras" && new Set(van.breedtes.map(dekbedBij)).size === 1);

const KUSSEN = ["cryotex-memory-foam-kussen", "hotel-verenkussen", "3d-sense-kussen", "cryotex-orthiflex-kussen"];
const OVERTREK = [
  "washed-katoen-dekbedovertrek",
  "stone-washed-taupe-dekbedovertrek",
  "hotel-brata-dekbedovertrek",
  "isabella-dekbedovertrek",
  "edvard-dekbedovertrek",
  "uni-satin-dekbedovertrek",
  "berlin-dekbedovertrek",
  "durk-dekbedovertrek",
];
const HOESLAKEN = ["jersey-hoeslaken", "percale-hoeslaken", "satijn-hoeslaken"];
const SLOPEN = ["katoen-kussenslopen", "katoensatijn-kussenslopen"];
const DEKBED = ["bamboe-touch-dekbed", "hoteldekbed-percale"];
const LAKENSET = ["bamboekatoen-lakenset"];
const COOLING = ["cryotex-cooling-dekbed"];
const WATERDICHT = ["waterdicht-hoeslaken"];
/** Hetzelfde product in een andere kleur. Staat in de lijst van de eigenaar, maar levert niets op: wat in de mand ligt bevelen we nooit aan, ook niet in een andere kleur of maat (overdracht 7.1). */
const KLEUR = "andere-kleur" as const;

type Plek = string[] | typeof KLEUR;
/** Per product de kaartjes in volgorde. Uit elke plek komt er hooguit één: de eerste die past en op voorraad is. */
const COMBINATIES: Record<string, Plek[]> = {
  "bamboekatoen-lakenset": [COOLING, KUSSEN, KLEUR, WATERDICHT],
  // Onder het Cooling Dekbed slaap je direct, en de dekbedset heeft ook geen overtrek nodig: daar raden we er dus geen bij aan.
  "cryotex-cooling-dekbed": [KUSSEN, LAKENSET, WATERDICHT],
  "deluxe-percale-dekbedset": [KUSSEN, HOESLAKEN, WATERDICHT],
  "bamboe-touch-dekbed": [OVERTREK, KUSSEN, HOESLAKEN],
  "hoteldekbed-percale": [OVERTREK, KUSSEN, HOESLAKEN],
  ...Object.fromEntries([...OVERTREK, "bianco-dekbedovertrek", "breccia-dekbedovertrek", "nero-dekbedovertrek"].map((s) => [s, [HOESLAKEN, DEKBED, KUSSEN] as Plek[]])),
  ...Object.fromEntries([...HOESLAKEN, "double-jersey-hoeslaken"].map((s) => [s, [KLEUR, SLOPEN, OVERTREK] as Plek[]])),
  "waterdicht-hoeslaken": [LAKENSET, HOESLAKEN, KUSSEN],
  // Geen losse slopen bij kussens tot de eigenaar zegt dat 60 × 70 goed genoeg past.
  ...Object.fromEntries(KUSSEN.map((s) => [s, [COOLING, LAKENSET] as Plek[]])),
  ...Object.fromEntries(SLOPEN.map((s) => [s, [HOESLAKEN, OVERTREK] as Plek[]])),
  sierkussen: [KLEUR, LAKENSET],
};

/** Alles wat in de lijst staat, voor de test: elke naam moet bestaan. */
export const AANBEVOLEN_FAMILIES = [...new Set([...Object.keys(COMBINATIES), ...Object.values(COMBINATIES).flatMap((p) => p.flatMap((x) => (x === KLEUR ? [] : x)))])];

export interface Aanbeveling {
  /** WooCommerce product ID's voor het meten (Core, /reco-log en _ssc_reco). */
  from: number;
  to: number;
  naam: string;
  kleur: string;
  beeld: Foto | null;
  href: string;
  /** Prijs van de gekozen variant, anders de laagste die past. */
  prijsUsdCents: number;
  /** De variant die er meteen in kan. null: we weten het niet zeker, de klant kiest eerst uit `varianten`. */
  variant: WinkelVariant | null;
  /** Alle maten die passen en op voorraad zijn. */
  varianten: WinkelVariant[];
}

export interface Mandproduct {
  productId: number;
  variationId: number;
}

const nuLeverbaar = (v: WinkelVariant) => v.productId !== null && (v.voorraad === "op-voorraad" || v.voorraad === "bijna-uitverkocht");

interface Regel {
  product: WinkelProduct;
  variant: WinkelVariant;
  maat: Maat | null;
}

export function aanbevelingen(winkel: WinkelProduct[], mand: Mandproduct[], max = 3): Aanbeveling[] {
  const regels = mand.flatMap((m): Regel[] => {
    for (const product of winkel) {
      const variant = product.varianten.find((v) => v.productId === m.productId && v.variationId === m.variationId);
      if (variant) return [{ product, variant, maat: product.maatsoort ? leesMaat(variant.keuzes.Maat) : null }];
    }
    return [];
  });
  const delenInMand = new Set(regels.flatMap((r) => r.product.delen));
  const inMand = new Set(regels.map((r) => r.product));
  const uit: Aanbeveling[] = [];
  /** Hooguit één kaartje per onderdeel: niet twee kussens of twee dekbedden naast elkaar. */
  const gebruikt = new Set<string>();
  const onderdeel = (p: WinkelProduct) => p.delen[0] ?? p.sleutel;
  // De maat komt van het product zelf; heeft dat er geen (een kussen), dan van de rest van de mand.
  const bronnenVoor = (van: Regel) => (van.product.maatsoort ? [van] : regels.filter((r) => r.product.maatsoort));

  /** Welke varianten van `doel` passen bij de maten in de mand? Leeg: niets aanbevelen. */
  const passend = (doel: WinkelProduct, van: Regel): WinkelVariant[] => {
    const kandidaten = doel.varianten.filter(nuLeverbaar);
    if (!doel.maatsoort) return kandidaten;
    const bronnen = bronnenVoor(van);
    if (bronnen.some((b) => !b.maat)) return [];
    return kandidaten.filter((v) => {
      const maat = leesMaat(v.keuzes.Maat);
      return !!maat && bronnen.every((b) => past(b.maat!, b.product.maatsoort, maat, doel.maatsoort));
    });
  };

  const maak = (doel: WinkelProduct, van: Regel): Aanbeveling | null => {
    if (inMand.has(doel) || gebruikt.has(onderdeel(doel)) || doel.delen.some((d) => delenInMand.has(d))) return null;
    const varianten = passend(doel, van);
    if (varianten.length === 0) return null;
    // Liefst dezelfde kleur als wat er al ligt (wit bij wit), anders de eerste in de volgorde van de winkel.
    const kleuren = doel.kleuren.filter((k) => varianten.some((v) => v.kleur === k.naam));
    const kleur: WinkelKleur | undefined = kleuren.find((k) => k.naam === van.variant.kleur) ?? kleuren[0];
    const opties = varianten.filter((v) => v.kleur === (kleur?.naam ?? ""));
    // Een aantal hoeft niemand te kiezen: één stuk. Een maat of vulling wel, als er meer dan één past.
    const alleenAantal = opties.every((v) => Object.keys(v.keuzes).every((n) => n === "Aantal"));
    const bronnen = bronnenVoor(van);
    const zeker = !doel.maatsoort || (bronnen.length > 0 && bronnen.every((b) => eenduidig(b.maat!, b.product.maatsoort, doel.maatsoort)));
    const variant = (opties.length === 1 && zeker) || alleenAantal ? [...opties].sort((a, b) => a.prijsUsdCents - b.prijsUsdCents)[0] : null;
    return {
      from: van.variant.productId!,
      to: opties[0].productId!,
      naam: doel.kleurpagina === "eigen" ? naamMetKleur(doel, kleur?.naam) : doel.naam,
      kleur: kleur?.naam ?? "",
      beeld: kleur ? kleur.beeld : doel.beeld,
      href: variant ? variantHref(doel, variant) : (kleur?.href ?? `/product/${doel.slug}`),
      prijsUsdCents: variant?.prijsUsdCents ?? Math.min(...opties.map((v) => v.prijsUsdCents)),
      variant,
      varianten: alleenAantal && variant ? [variant] : opties,
    };
  };

  // Om en om: eerst het beste kaartje van elk product in de mand, dan de tweede plek. Nieuwste product eerst.
  const volgorde = [...regels].reverse();
  const plekken = Math.max(0, ...volgorde.map((r) => COMBINATIES[r.product.sleutel]?.length ?? 0));
  for (let plek = 0; plek < plekken; plek++) {
    for (const van of volgorde) {
      if (uit.length >= max) return uit;
      const keuze = COMBINATIES[van.product.sleutel]?.[plek];
      if (!keuze || keuze === KLEUR) continue;
      for (const doel of keuze.flatMap((s) => winkel.filter((p) => p.sleutel === s))) {
        const a = maak(doel, van);
        if (!a || uit.some((u) => u.to === a.to)) continue;
        uit.push(a);
        gebruikt.add(onderdeel(doel));
        break;
      }
    }
  }
  return uit;
}

/** De regel voor de winkelmand bij een kaartje. null: eerst een maat kiezen. */
export const aanbevelingRegel = (winkel: WinkelProduct[], a: Aanbeveling, variant = a.variant) => {
  const product = variant && winkel.find((p) => p.varianten.includes(variant));
  return product ? naarMandregel(product, variant!) : null;
};
