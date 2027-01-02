// Titel, omschrijving en vast adres per pagina. Teksten uit het SEO document; "eigen" staat erbij waar dat document niets
// had. De titels zijn compleet: gebruik ze via metadataVan(), anders plakt de layout er nog een keer "| SleepStore" achter.
import type { Metadata } from "next";
import { CATEGORIEEN, categorie } from "@/config/categorieen";
import type { CategorieSlug } from "@/config/structure";
import { CATEGORIETEKSTEN } from "@/content/categorieen";
import { naamMetKleur, paginaSlugs, type Productpagina, type WinkelProduct } from "@/lib/catalog/winkel";

export interface PaginaSeo {
  titel: string;
  omschrijving: string;
  /** Pad zonder domein en zonder keuze: "/product/hoeslaken-jersey-wit". */
  pad: string;
}

/** Vaste laatste zin in elke omschrijving van een product. */
export const SLOTZIN = "Ophalen in Hermitage Mall of op zaterdag bezorgd in Paramaribo.";

export const PAGINAS = {
  home: {
    titel: "Beddengoed kopen in Suriname | SleepStore",
    omschrijving: "Lakensets, dekbedden, hoeslakens en kussens voor warme nachten. Bestel online of kom voelen in onze winkel in Hermitage Mall, Paramaribo.",
    pad: "/",
  },
  // Eigen teksten, met feiten uit Paper en de voorwaarden.
  vragen: { titel: "Veelgestelde vragen | SleepStore", omschrijving: "Antwoord op vragen over bestellen, betalen, ophalen, bezorgen, ruilen en maten bij SleepStore in Paramaribo.", pad: "/veelgestelde-vragen" },
  contact: { titel: "Contact en openingstijden | SleepStore", omschrijving: "Bel 468 000, stuur een WhatsApp bericht of kom langs in Hermitage Mall, Unit 54, Paramaribo. Open van maandag t/m zaterdag, 09:00 tot 21:00.", pad: "/contact" },
  voorwaarden: { titel: "Algemene voorwaarden | SleepStore", omschrijving: "De voorwaarden van SleepStore N.V. over bestellen, betalen, ophalen, bezorgen en terugbrengen binnen 3 dagen.", pad: "/algemene-voorwaarden" },
  privacy: { titel: "Privacybeleid | SleepStore", omschrijving: "Welke gegevens SleepStore verzamelt, waarvoor we ze gebruiken, met wie we ze delen en welke rechten je hebt.", pad: "/privacybeleid" },
  recensies: { titel: "Recensies van klanten | SleepStore", omschrijving: "Lees wat klanten zeggen over SleepStore, onze winkel voor beddengoed in Hermitage Mall, Paramaribo.", pad: "/recensies" },
} satisfies Record<string, PaginaSeo>;

/** Categorieën zonder goedgekeurde tekst (eigen). */
const CATEGORIE_EIGEN: Partial<Record<CategorieSlug, Omit<PaginaSeo, "pad">>> = {
  "gift-vouchers": { titel: "Gift voucher kopen in Suriname | SleepStore", omschrijving: "Geef een heerlijke nachtrust cadeau. Een fysieke cadeaukaart van $50, $100 of $150, op te halen in Hermitage Mall, Paramaribo." },
  oplegmatrassen: { titel: "Oplegmatras kopen in Suriname | SleepStore", omschrijving: `Een extra laag op je matras voor meer comfort en een koeler bed. ${SLOTZIN}` },
  "bad-en-beauty": { titel: "Bad en beauty | SleepStore", omschrijving: `Zachte badjassen, satijnen beauty sets en handige vernevelaars. ${SLOTZIN}` },
};

export function categorieSeo(slug: CategorieSlug): PaginaSeo {
  const tekst = CATEGORIETEKSTEN[slug]?.google ?? CATEGORIE_EIGEN[slug];
  if (!tekst) throw new Error(`Geen SEO tekst voor categorie ${slug}`);
  return { ...tekst, pad: categorie(slug)!.href };
}

/** Titels uit het SEO document, op productslug. Andere producten: de volledige naam. */
const PRODUCTTITEL: Record<string, string> = {
  "signature-4-delige-beddengoedset-desert-brown": "Bamboekatoen lakenset voor de tropen",
  "cryotex-cooling-comforter": "Verkoelend dekbed kopen in Suriname",
  "deluxe-katoen-percale-dekbedset": "Katoenen dekbed met kussenslopen",
  "dekbed-bamboe-touch": "Dekbed voor een slaapkamer met airco",
  "cryotex-orthiflex-pillow": "Orthopedisch gezondheidskussen",
  "cryotex-cooling-pillow": "Verkoelend memory foam kussen",
  "3d-sense-cotton-pillow": "3D Sense hoofdkussen van katoen",
  "hotel-verenkussen": "Hotel verenkussen 50 × 70 cm",
  "stone-washed-taupe-katoenen-dekbedovertrek": "Dekbedovertrek Stone Washed katoen",
  "hoeslaken-jersey-wit": "Jersey hoeslaken, ook in paars",
  "hoeslaken-glad-katoen-wit": "Katoenen hoeslaken van percale",
};
/** Voor de test: elke slug hierboven moet bestaan. */
export const SLUGS_MET_EIGEN_TITEL = Object.keys(PRODUCTTITEL);

type Pagina = Extract<Productpagina, { soort: "pagina" }>;

export function productSeo({ product, kleur, canoniek }: Pagina): PaginaSeo {
  const slug = canoniek.split("/").pop()!;
  const naam = naamMetKleur(product, product.kleurpagina === "eigen" ? kleur?.naam : undefined);
  const titel = PRODUCTTITEL[slug];
  // Zonder eigen titel staat de naam ook in de omschrijving: een paar overtrekken delen dezelfde regel.
  const begin = titel ? product.regel : `${naam}. ${product.regel}`;
  const slot = product.categorie === "gift-vouchers" ? "Op te halen in Hermitage Mall, Paramaribo." : SLOTZIN;
  return { titel: `${titel ?? naam} | SleepStore`, omschrijving: `${begin} ${slot}`, pad: canoniek };
}

/** Metadata voor generateMetadata(). `beeld`: pad of volledig adres van de foto bij delen; anders het beeld van de layout. */
export function metadataVan(p: PaginaSeo, beeld?: { src: string; breedte: number; hoogte: number; alt: string } | null): Metadata {
  return {
    title: { absolute: p.titel },
    description: p.omschrijving,
    alternates: { canonical: p.pad },
    // Next voegt openGraph niet samen met de layout: wat hier niet staat valt weg, dus ook de vaste velden.
    openGraph: {
      title: p.titel,
      description: p.omschrijving,
      url: p.pad,
      siteName: "SleepStore",
      locale: "nl_SR",
      type: "website",
      images: beeld
        ? [{ url: beeld.src, width: beeld.breedte, height: beeld.hoogte, alt: beeld.alt }]
        : [{ url: "/ontwerp/deelbeeld.jpg", width: 1200, height: 630, alt: "SleepStore, beddengoed voor de tropen" }],
    },
  };
}

/** Paden voor de sitemap: alleen wat bestaat en te koop is, nooit ontwerpgegevens of doorverwijzingen. */
export function sitemapPaden(winkel: WinkelProduct[]): string[] {
  const teKoop = winkel.filter((p) => p.status === "te-koop");
  return [
    ...Object.values(PAGINAS).map((p) => p.pad),
    ...CATEGORIEEN.filter((c) => teKoop.some((p) => p.categorie === c.slug)).map((c) => c.href),
    ...paginaSlugs(winkel).map((slug) => `/product/${slug}`),
  ];
}
