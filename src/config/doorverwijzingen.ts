// Oude adressen van de huidige sleepstore.sr en waar ze op de nieuwe site heen gaan. Gelezen uit de sitemap van de winkel op
// 2 januari 2027. Bedoeld voor redirects() in next.config.ts, daarom alleen relatieve imports en geen netwerk.
// Nieuwe bundeling: niets doen, de regels voor kleuren komen uit config/structure.ts.
import { sleutel, WINKEL_FAMILIES } from "./structure";

export interface Doorverwijzing {
  source: string;
  destination: string;
  /** true: 308, Google neemt het nieuwe adres over. false: tijdelijk, er is nog geen vaste plek. */
  permanent: boolean;
}

const vast = (source: string, destination: string): Doorverwijzing => ({ source, destination, permanent: true });
const tijdelijk = (source: string, destination: string): Doorverwijzing => ({ source, destination, permanent: false });

/** Kleuren die op de site samen één pagina hebben: de oude pagina per kleur gaat naar die pagina met de kleur gekozen. */
const gebundeld = WINKEL_FAMILIES.filter((f) => f.kleurpagina !== "eigen").flatMap((f) =>
  f.members.slice(1).map((lid) => ({ slug: lid.slug, naar: `/product/${f.members[0].slug}?kleur=${sleutel(lid.color)}` })),
);

/** Oude productcategorieën (/c/…). Een soort hoeslaken heeft geen eigen pagina: dat is de pagina met het filter erop. */
const CATEGORIE: Record<string, string> = {
  beddengoedsets: "/lakensets",
  dekbed: "/dekbedden",
  dekbedden: "/dekbedden",
  "verkoelende-dekbedden": "/dekbedden",
  dekbedovertrekken: "/dekbedovertrekken",
  hoeslakens: "/hoeslakens",
  "jersey-hoeslakens": "/hoeslakens?soort=jersey",
  "percale-katoen-hoeslakens": "/hoeslakens?soort=percale",
  "satijnen-hoeslakens": "/hoeslakens?soort=satijn",
  "waterdichte-hoeslakens": "/hoeslakens?soort=waterdicht",
  hoofdkussens: "/hoofdkussens",
  kussenslopen: "/kussenslopen",
  oplegmatrassen: "/oplegmatrassen",
  "bad-beauty": "/bad-en-beauty",
  badtextiel: "/bad-en-beauty",
  "beauty-sets": "/bad-en-beauty",
  vernevelaars: "/bad-en-beauty",
};
/** Labels zonder eigen pagina op de nieuwe site. Tijdelijk, want een aanbiedingenpagina kan nog komen. */
const LABELS = ["nieuw", "populair", "sale", "preorder", "overige", "bis"];

export const DOORVERWIJZINGEN: Doorverwijzing[] = [
  // Eerst de gebundelde kleuren, ook op het oude adres: zo is het altijd één stap en nooit een ketting.
  ...gebundeld.flatMap(({ slug, naar }) => [vast(`/p/${slug}`, naar), vast(`/product/${slug}`, naar)]),
  vast("/p/:slug", "/product/:slug"),
  ...Object.entries(CATEGORIE).map(([oud, nieuw]) => vast(`/c/${oud}`, nieuw)),
  ...LABELS.map((label) => tijdelijk(`/c/${label}`, "/")),
  // De bovenliggende categorie staat soms in het adres: /c/hoeslakens/jersey-hoeslakens.
  ...Object.entries(CATEGORIE).map(([oud, nieuw]) => vast(`/c/:boven/${oud}`, nieuw)),
  // Adressen uit de vorige opzet van deze site.
  ...["jersey", "percale", "satijn", "waterdicht"].map((soort) => vast(`/hoeslakens/${soort}`, `/hoeslakens?soort=${soort}`)),
  // Pagina's
  vast("/w", "/"),
  vast("/contact-oud", "/contact"),
  vast("/annuleringen-retouren", "/veelgestelde-vragen#ruilen-en-terugbrengen"),
  vast("/winkelwagen", "/afrekenen"),
  vast("/insiders", "/account"),
  tijdelijk("/order-tracking", "/account"),
  tijdelijk("/vergelijken", "/hoofdkussens"),
  // De oude maattabel en producttags hebben geen eigen pagina meer; de categorie legt de maten uit.
  vast("/ckit_size_guide/:pad*", "/veelgestelde-vragen#maat-en-advies"),
  vast("/producttag/bamboe", "/lakensets"),
  vast("/producttag/katoen", "/"),
  vast("/producttag/satijn", "/"),
];

/** Aan sinds de productpagina ?kleur= leest: een oude link naar de paarse hoeslaken komt op de paarse uit. */
const AAN = true;

/** Voor redirects() in next.config.ts. */
export const doorverwijzingen = (aan: boolean = AAN): Doorverwijzing[] => (aan ? DOORVERWIJZINGEN : []);

/**
 * Oude adressen waarvoor nog een besluit nodig is. Ze geven op de nieuwe site een 404 tot er een pagina of doorverwijzing is.
 * De blogberichten en categorieën zijn voorbeeldinhoud van het WordPress thema en mogen verdwijnen.
 */
export const ZONDER_BESTEMMING = ["/privacybeleid", "/over-ons", "/blog", "/survey", "/prijsaanpassing", "/vacature-social-media-creator", "/allround-winkelmedewerker"];
