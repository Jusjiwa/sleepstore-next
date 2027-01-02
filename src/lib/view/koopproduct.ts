// Van de catalogus naar de productpagina: de enige plek waar een WinkelProduct wordt omgezet in wat Koopdeel nodig heeft.
// Draait op de server. Prijzen, voorraad, mandregel en adressen komen kant en klaar uit de catalogus.
import "server-only";
import { EIGEN_BEELDEN } from "@/config/beelden";
import { EXTRAS, OP_ZAND } from "@/config/extras";
import { sleutel, WINKEL_FAMILIES, type CategorieSlug } from "@/config/structure";
import { blokfoto, PRODUCTTEKSTEN, type Icoon } from "@/content/producten";
import { PRODUCTVRAGEN } from "@/content/productvragen";
import type { KoopProduct } from "@/components/product/Koopdeel";
import type { KaartjeProduct, VerhaalDeel } from "@/components/product/onder";
import { bestandsnaam } from "@/lib/catalog/fotos";
import { kaartenIn, kaartVanSlug, laagstePrijs, naamMetKleur, naarMandregel, staffel, variantHref, type Productpagina, type WinkelKaart, type WinkelKleur, type WinkelProduct } from "@/lib/catalog/winkel";
import { bedragKaart, dollars } from "@/lib/money";
import { productSeo } from "@/lib/seo";
import { sizeRows } from "@/lib/size-match";
import type { Keuze, KeuzeGroep } from "./koop";
import type { Beeld, FilmInGalerij, Foto, IcoonNaam, ProductPunt } from "./types";

export type Pagina = Extract<Productpagina, { soort: "pagina" }>;

// ---- Punten onder de prijs ----

const ICOON: Record<Icoon, IcoonNaam> = {
  banknote: "biljet", "calendar-check": "datum", cloud: "wolk", crown: "kroon", droplets: "druppels", expand: "rekt", feather: "veer", "flower-2": "bloem", gift: "cadeau",
  heart: "hart", layers: "lagen", "move-vertical": "hoogte", "package-check": "pakket", "person-standing": "houding", "ruler-dimension-line": "maat", snowflake: "sneeuw", sparkles: "glans", wind: "wind",
};
/** Producten die niet in Paper staan: de punten komen uit config/structure.ts, hier alleen het icoon erbij. */
const ICONEN: Record<string, [IcoonNaam, IcoonNaam, IcoonNaam]> = {
  "verkoelend-oplegmatras": ["sneeuw", "rekt", "druppels"],
  "badjas-soft-terry": ["wolk", "wind", "hart"],
  "satijnen-beauty-set": ["cadeau", "hart", "glans"],
  "draagbare-vernevelaar": ["veer", "wind", "hart"],
  "draagbare-vernevelaar-kids": ["veer", "wind", "kroon"],
};
function puntenVan(p: WinkelProduct): ProductPunt[] {
  const tekst = PRODUCTTEKSTEN[p.sleutel];
  if (tekst) return tekst.punten.map((punt) => ({ icoon: ICOON[punt.icoon], tekst: punt.tekst }));
  const regels = WINKEL_FAMILIES.find((f) => f.slug === p.sleutel)?.highlights ?? [];
  return regels.slice(0, 3).map((regel, i) => ({ icoon: (ICONEN[p.sleutel] ?? ["hart", "hart", "hart"])[i], tekst: regel }));
}

// ---- Specificaties ----

/** Claims zonder bewijs (en zonder plek in Paper) en regels die in de winkel fout staan. Gemeld in het rapport van ronde 3. */
const WEG = /^anti|^hypoallergeen|^certificering(en)?$|^kleur$/i;
/** Spreekt de goedgekeurde tekst tegen: de buitenkant van het Bamboe Touch Dekbed is geen 100% bamboe. */
const FOUT: Record<string, string[]> = { "bamboe-touch-dekbed": ["Tijk"] };
/** Zelfde feit, netter geschreven. */
const netjes = (tekst: string) =>
  tekst
    .replace(/\s*graden °C/gi, " °C")
    .replace(/(\d)\s*x\s*(\d)/g, "$1 × $2")
    .replace(/^Ja, geschikt voor droger$/i, "Ja")
    .replace(/^Nee, niet geschikt$/i, "Nee")
    .replace(/^Envelope sluiting$/i, "Envelopsluiting")
    .replace(/^T233 TC$/, "233 TC")
    .replace(/Hotel Sluiting/, "Hotelsluiting")
    .replace(/(\d+) ?gsm/gi, "$1 gram per m²");

const WEL: Record<string, [string, string][]> = {
  // De winkel heeft hier geen specificaties. Dezelfde feiten staan in de goedgekeurde vragen bij dit product.
  "cryotex-cooling-dekbed": [["Merk", "Dutch Caribbean Bedding"], ["Buitenkant", "CryoTex© aan beide kanten"], ["Vulling", "Licht, met een mix van silk"], ["Overtrek", "Niet nodig"]],
  "bamboekatoen-lakenset": [["Merk", "Dutch Caribbean Bedding"], ["Materiaal", "60% bamboe viscose en 40% katoen, in satijn geweven"], ["In de set", "Hoeslaken, bovenlaken en 2 kussenslopen van 50 × 70 cm"], ["Matrashoogte", "Tot 40 cm"]],
};

export function specificatiesVan(p: WinkelProduct): { naam: string; waarde: string }[] {
  const winkel = p.specificaties.filter(([naam]) => !WEG.test(naam) && !FOUT[p.sleutel]?.includes(naam)).map(([naam, waarde]): [string, string] => [naam.replace(/\?$/, ""), netjes(waarde)]);
  const regels = PRODUCTTEKSTEN[p.sleutel]?.specificaties ?? WEL[p.sleutel] ?? winkel;
  return regels.map(([naam, waarde]) => ({ naam, waarde }));
}

export function onderhoudVan(p: WinkelProduct): { kop: string; alineas: string[] } | null {
  const tekst = PRODUCTTEKSTEN[p.sleutel]?.onderhoud;
  if (tekst || !WEL[p.sleutel]) return tekst ?? null;
  // Paper tekent hier "Materiaal en onderhoud" zonder inhoud: de antwoorden uit de vragen zeggen precies dat.
  const alineas = (PRODUCTVRAGEN[p.sleutel] ?? []).filter((v) => /gemaakt\?$|^Wat is |^Hoe was /.test(v.vraag)).map((v) => v.antwoord);
  return { kop: "Materiaal en onderhoud", alineas };
}

// ---- Keuzes ----

/** Paginagrote producten met de naam onder de fototegel; sierkussens tonen alleen de foto, vier op een rij. */
const NAAM_ONDER = (p: WinkelProduct) => p.categorie !== "sierkussens";

const tegelfoto = (p: WinkelProduct, k: WinkelKleur): Beeld | null => {
  const pakket = EIGEN_BEELDEN[k.slug]?.pakket;
  if (pakket) return { ...pakket, alt: "" };
  const naam = EXTRAS[p.slug]?.tegels?.[k.naam];
  if (naam?.startsWith("/")) return { src: naam, breedte: 208, hoogte: 140, alt: "" };
  const foto = k.fotos.find((f) => bestandsnaam(f.src) === naam) ?? k.beeld;
  return foto && { src: foto.src, breedte: foto.breedte, hoogte: foto.hoogte, alt: "" };
};

function groepenVan(p: WinkelProduct): KeuzeGroep[] {
  const groepen: KeuzeGroep[] = [];
  const woorden = (waarden: string[]) => (waarden.length > 1 ? Object.fromEntries(waarden.map((w) => [w, sleutel(w)])) : undefined);
  if (p.kleuren.length > 1) {
    // Heeft elke kleur een eigen pagina, dan zegt het pad welke kleur het is.
    const adres = p.kleurpagina === "eigen" ? undefined : woorden(p.kleuren.map((k) => k.naam));
    groepen.push(
      p.kleurkeuze === "fototegels"
        ? { naam: "Kleur", soort: "fotos", adres, naamOnder: NAAM_ONDER(p), kolommen: p.kleuren.length === 2 ? 2 : 3, opties: p.kleuren.map((k) => ({ naam: k.naam, beeld: tegelfoto(p, k) })) }
        : { naam: "Kleur", soort: "bolletjes", adres, opties: p.kleuren.map((k) => ({ naam: k.naam, hex: k.hex })) },
    );
  }
  const korting = new Map(staffel(p).map((s) => [s.variant.keuzes.Aantal, s]));
  for (const { naam, waarden } of p.opties) {
    const adres = woorden(waarden);
    if (naam === "Maat") {
      const noot = (maat: string) => p.varianten.find((v) => v.keuzes.Maat === maat)?.noot ?? "";
      groepen.push({
        naam,
        soort: "lijst",
        adres,
        eerstKiezen: !p.keuzeVooraf && waarden.length > 1,
        opties: waarden.map((w) => ({ naam: w })),
        hulp: p.maatsoort ? sizeRows(p.maatsoort === "matras" ? "sheet" : "duvet", waarden.map((w) => ({ value: w, main: w, note: noot(w) }))) : undefined,
      });
    } else if (naam === "Aantal") {
      // Een aantal met maar een mogelijkheid is geen keuze (Hotel Verenkussen).
      if (waarden.length < 2) continue;
      const beeld = p.fotos[0] ?? p.beeld;
      groepen.push({
        naam,
        soort: "aantal",
        adres,
        opties: waarden.map((w) => {
          const s = korting.get(w);
          return { naam: w, toon: w.replace("hoofdkussen", "kussen"), beeld: beeld && { ...beeld, alt: "" }, korting: s?.bespaarUsdCents ? { cents: s.bespaarUsdCents, procent: s.procent } : undefined };
        }),
      });
    } else {
      groepen.push({ naam, soort: "vakken", adres, opties: waarden.map((w) => ({ naam: w, alleenPrijs: naam === "Waarde" })), uitleg: naam === "Vulling" ? PRODUCTTEKSTEN[p.sleutel]?.toelichting : undefined });
    }
  }
  return groepen;
}

// ---- Het koopdeel ----

/** Hoe het product in een zin heet, voor WhatsApp en "zodra dit kussen weer op voorraad is". */
const WOORD: Record<CategorieSlug, { lid: "de" | "het" | "een"; dit: string }> = {
  hoofdkussens: { lid: "het", dit: "dit kussen" },
  sierkussens: { lid: "het", dit: "dit kussen" },
  lakensets: { lid: "de", dit: "deze set" },
  dekbedden: { lid: "het", dit: "dit dekbed" },
  hoeslakens: { lid: "het", dit: "dit hoeslaken" },
  dekbedovertrekken: { lid: "het", dit: "dit overtrek" },
  kussenslopen: { lid: "de", dit: "dit product" },
  oplegmatrassen: { lid: "het", dit: "dit oplegmatras" },
  "bad-en-beauty": { lid: "de", dit: "dit product" },
  "gift-vouchers": { lid: "een", dit: "deze voucher" },
};
const IS_SET = new Set(["deluxe-percale-dekbedset", "satijnen-beauty-set"]);

const zinsnaam = (naam: string) => (/^(Bamboekatoen|Draagbare|Satijnen|Gift|Sierkussen|Kussensloop|Dekbedovertrek|Badjas|Verkoelend)/.test(naam) ? naam[0].toLowerCase() + naam.slice(1) : naam);

export function koopProduct({ product: p, titel }: Pick<Pagina, "product" | "titel">): KoopProduct {
  const groepen = groepenVan(p);
  const eigenNaam = p.kleurpagina === "eigen" && p.categorie !== "lakensets";
  const { lid, dit } = IS_SET.has(p.sleutel) ? ({ lid: "de", dit: "deze set" } as const) : WOORD[p.categorie];
  const toelichting = p.categorie === "sierkussens" ? undefined : PRODUCTTEKSTEN[p.sleutel]?.toelichting;
  return {
    naam: titel,
    onderwerp: `${lid} ${zinsnaam(eigenNaam ? p.naam : titel)}`,
    ditProduct: dit,
    groepen,
    varianten: p.varianten.map((v) => {
      const alles: Keuze = { Kleur: v.kleur, ...v.keuzes };
      const kleur = p.kleuren.find((k) => k.naam === v.kleur);
      return {
        productId: v.productId,
        variationId: v.variationId ?? 0,
        keuzes: Object.fromEntries(groepen.map((g) => [g.naam, alles[g.naam]])),
        cents: v.prijsUsdCents,
        voorraad: v.voorraad,
        foto: kleur?.beeld?.src,
        href: variantHref(p, v),
        naam: eigenNaam ? naamMetKleur(p, v.kleur) : undefined,
        regel: naarMandregel(p, v),
      };
    }),
    punten: puntenVan(p),
    foto: p.beeld?.src ?? null,
    spaarpunten: p.categorie !== "gift-vouchers",
    toelichting,
    ontwerp: p.status === "notConfigured",
  };
}

// ---- Foto's en film ----

const galerijfoto = ({ src, alt, breedte, hoogte }: Foto & { breedte: number; hoogte: number }): Foto => {
  const eigen = OP_ZAND[bestandsnaam(src)];
  return eigen ? { src: eigen, alt, breedte: 1516, hoogte: 1516 } : { src, alt, breedte, hoogte };
};

/** Alles voor ProductBovenkant. Alle kleuren staan al in de pagina, zodat kiezen geen nieuwe pagina hoeft op te halen. */
export function bovenkant(pagina: Pagina) {
  const { product: p, kleur } = pagina;
  const video = EXTRAS[p.slug]?.video;
  const film: FilmInGalerij | undefined = video && { src: video.src, poster: video.poster.src, titel: video.title };
  const tegels = EXTRAS[p.slug]?.tegels;
  /** De winkel heeft een rij foto's voor alle kleuren samen (vernevelaar Kids): dan de foto van de gekozen kleur vooraan. */
  const voorop = (k: WinkelKleur) => [...k.fotos].sort((a, b) => Number(bestandsnaam(b.src) === tegels?.[k.naam]) - Number(bestandsnaam(a.src) === tegels?.[k.naam]));
  const gedeeld = p.kleuren.length > 1 && p.kleuren.every((k) => k.fotos[0]?.src === p.kleuren[0].fotos[0]?.src);
  return {
    product: koopProduct(pagina),
    fotos: (kleur?.fotos ?? p.fotos).map(galerijfoto),
    fotosPerKleur: p.kleuren.length > 1 ? Object.fromEntries(p.kleuren.map((k) => [k.naam, (gedeeld ? voorop(k) : k.fotos).map(galerijfoto)])) : undefined,
    film,
    // Paper: bij hoeslakens, sierkussens en de gift voucher staan alle foto's onder elkaar.
    alleFotos: ["hoeslakens", "sierkussens", "gift-vouchers"].includes(p.categorie),
    // Niet in Paper getekend, en in een liggend vak valt er een stuk van het product af.
    vierkant: ["bad-en-beauty", "kussenslopen"].includes(p.categorie) || ["bamboe-touch-dekbed", "hoteldekbed-percale"].includes(p.sleutel),
    voorkeur: kleur ? { Kleur: kleur.naam } : undefined,
    paginatitels: p.kleurpagina === "eigen" ? Object.fromEntries(p.kleuren.map((k) => [k.naam, productSeo({ ...pagina, kleur: k, canoniek: k.href }).titel])) : undefined,
  };
}

export const verhaalVan = ({ product: p, kleur }: Pagina): VerhaalDeel[] => (PRODUCTTEKSTEN[p.sleutel]?.verhaal ?? []).map(({ kop, tekst, beeld }) => ({ kop, tekst, beeld: beeldVan(blokfoto(beeld, p, kleur?.naam), beeld) }));

const beeldVan = (foto: (Beeld & { alt: string }) | null, bron: { positie?: string } | { passend?: boolean } | null) =>
  foto && { ...foto, positie: bron && "positie" in bron ? bron.positie : undefined, passend: bron && "passend" in bron ? bron.passend : undefined };

export function kenmerkenVan({ product: p, kleur }: Pagina): { titel: string; blokken: VerhaalDeel[] } | null {
  const k = PRODUCTTEKSTEN[p.sleutel]?.kenmerken;
  const beelden = EXTRAS[kleur?.slug ?? p.slug]?.kenmerken;
  return k ? { titel: k.titel, blokken: k.blokken.map((b, i) => ({ kop: b.kop, tekst: b.tekst, beeld: blokfoto(b.beeld ?? beelden?.[i] ?? null, p, kleur?.naam) })) } : null;
}

/** Filmblok in Paper zonder tekst ernaast, en zonder regel in content/producten.ts. */
const FILMTITEL: Record<string, string> = { "cryotex-memory-foam-kussen": "Het Memory Foam kussen uitgelegd in één minuut" };

export function filmVan({ product: p, kleur }: Pagina): { titel: string; tekst?: string; film: { adres: string | null; poster: string } } | null {
  const film = PRODUCTTEKSTEN[p.sleutel]?.film;
  const titel = film?.titel ?? FILMTITEL[p.sleutel];
  const poster = EXTRAS[kleur?.slug ?? p.slug]?.filmposter;
  return titel && poster ? { titel, tekst: film?.tekst, film: { adres: film?.src ?? null, poster } } : null;
}

// ---- Andere producten ----

/** Wat er goed bij past: na de eigen categorie komen deze categorieën in "Andere klanten bekijken ook". */
const PAST_ERBIJ: Record<CategorieSlug, CategorieSlug[]> = {
  hoeslakens: ["kussenslopen", "lakensets", "dekbedovertrekken", "hoofdkussens"],
  lakensets: ["dekbedden", "hoofdkussens"],
  dekbedden: ["lakensets", "hoofdkussens"],
  dekbedovertrekken: ["dekbedden", "hoeslakens", "hoofdkussens"],
  kussenslopen: ["hoofdkussens", "hoeslakens", "lakensets"],
  hoofdkussens: ["kussenslopen", "dekbedden", "lakensets"],
  sierkussens: ["hoofdkussens", "lakensets"],
  oplegmatrassen: ["hoeslakens", "hoofdkussens", "lakensets"],
  "bad-en-beauty": ["bad-en-beauty", "kussenslopen", "lakensets"],
  "gift-vouchers": [],
};
/** Paper, op productslug: waar de lijst in content/producten.ts ontbreekt. */
const BEKIJK_OOK: Record<string, string[]> = { "cryotex-cooling-dekbed": ["signature-4-delige-beddengoedset-ocean-teal", "hotel-verenkussen", "cryotex-orthiflex-pillow"] };

const kaartje = (k: WinkelKaart): KaartjeProduct => ({ naam: k.naam, href: k.href, beeld: EIGEN_BEELDEN[k.slug]?.klein ? { ...EIGEN_BEELDEN[k.slug].klein!, alt: "" } : k.beeld, srd: k.prijsSrd });

/** Alleen wat er is en te koop is: vier kaartjes waar Paper er vier tekent, anders drie. */
export function bekijkOok(winkel: WinkelProduct[], { product: p, kleur }: Pagina): KaartjeProduct[] {
  const vast = PRODUCTTEKSTEN[p.sleutel]?.bekijkOok ?? BEKIJK_OOK[p.sleutel];
  const hier = (k: WinkelKaart) => k.sleutel !== p.sleutel || (p.kleurpagina === "eigen" && k.slug !== kleur?.slug);
  const bruikbaar = (k: WinkelKaart | null): k is WinkelKaart => !!k && hier(k) && k.voorraad !== "uitverkocht";
  // Staat deze kleur zelf in het rijtje, dan komt de eerste kleur ervoor in de plaats.
  if (vast) return vast.map((slug) => kaartVanSlug(winkel, slug === kleur?.slug ? p.slug : slug)).filter(bruikbaar).map(kaartje);
  const gekozen = PAST_ERBIJ[p.categorie].flatMap((c, i, lijst) => kaartenIn(winkel, c).filter(bruikbaar).slice(0, c === p.categorie ? 2 : lijst.length < 3 ? 2 : 1));
  return [...new Map(gekozen.map((k) => [k.href, k])).values()].slice(0, 3).map(kaartje);
}

/** "Combineer met percale katoen dekbedset" onder een hoofdkussen (Paper). Uitverkocht: dan geen kaartje. */
export function combineer(winkel: WinkelProduct[], { product: p }: Pagina): KaartjeProduct | null {
  const set = p.categorie === "hoofdkussens" ? winkel.find((x) => x.sleutel === "deluxe-percale-dekbedset") : undefined;
  const k = set && kaartVanSlug(winkel, set.slug);
  if (!set || !k || k.voorraad === "uitverkocht") return null;
  const cents = laagstePrijs(set);
  return { ...kaartje(k), naam: "Combineer met percale katoen dekbedset", regel: `${bedragKaart(cents)} · ${dollars(cents)}. 2 kussenslopen inbegrepen.` };
}

