// De winkelstructuur, vast in de code (eigenaar, 14 december 2026): categorieën, soorten en productfamilies.
// Productgegevens (prijs, maten, voorraad, foto's) komen uit WooCommerce; hier staat alleen hoe de winkel is ingedeeld
// en welke WooCommerce producten bij elkaar horen.
//
// Een familie is één product in verschillende kleuren. In WooCommerce is elke kleur een eigen product (bijvoorbeeld
// "Hoeslaken Jersey Katoen Wit" en "... Grijs"); op de site zijn het kleurrondjes op dezelfde productpagina die naar
// elkaar doorlinken. Een product zonder kleuren is een familie met één lid.
//
// Nieuw product toevoegen: zet het WooCommerce product ID bij de juiste familie (of maak een nieuwe familie) en deploy.
// Tekst in deze file is zichtbaar op de site: geen liggend streepje gebruiken.

export interface Member {
  /** WooCommerce product ID. */
  productId: number;
  /** Kleurnaam zoals de klant hem ziet. */
  color: string;
  /** Kleur van het rondje. */
  hex: string;
}

export interface Family {
  slug: string;
  /** Naam op de site, zonder kleur. */
  title: string;
  category: CategorySlug;
  /** Soort binnen de categorie (bijvoorbeeld jersey bij hoeslakens). */
  type?: string;
  /** Eén korte zin onder de titel. */
  tagline: string;
  /** Drie kernpunten onder de titel, kort en zonder claims die we niet kunnen bewijzen. */
  highlights: string[];
  members: Member[];
  /** Families die als "Ook mooi" op de productpagina staan (zelfde soort, andere stof). */
  related?: string[];
  /** Wat er in de verpakking zit, als dat niet uit de maat blijkt. */
  includes?: string;
}

export interface TypeDef {
  slug: string;
  title: string;
  /** Uitleg in gewone taal: waarom kies je deze soort. */
  intro: string;
}

export interface Category {
  slug: CategorySlug;
  title: string;
  /** Enkelvoud, voor zinnen als "Kies je hoeslaken". */
  singular: string;
  intro: string;
  types?: TypeDef[];
}

export const CATEGORY_SLUGS = ["lakensets", "dekbedden", "dekbedovertrekken", "hoeslakens", "kussenslopen", "hoofdkussens", "oplegmatrassen", "bad-en-beauty", "gift-vouchers"] as const;
export type CategorySlug = (typeof CATEGORY_SLUGS)[number];

export const CATEGORIES: Category[] = [
  {
    slug: "lakensets",
    title: "Lakensets",
    singular: "lakenset",
    intro: "Alles voor een opgemaakt bed in één set: bovenlaken, hoeslaken en twee kussenslopen.",
  },
  {
    slug: "dekbedden",
    title: "Dekbedden",
    singular: "dekbed",
    intro: "Lichte, ademende dekbedden voor warme nachten en voor slaapkamers met airco.",
  },
  {
    slug: "dekbedovertrekken",
    title: "Dekbedovertrekken",
    singular: "dekbedovertrek",
    intro: "Een overtrek om je dekbed, met bijpassende kussenslopen erbij.",
  },
  {
    slug: "hoeslakens",
    title: "Hoeslakens",
    singular: "hoeslaken",
    intro: "Het laken met elastiek rondom, dat strak om je matras blijft zitten.",
    types: [
      { slug: "jersey", title: "Jersey hoeslakens", intro: "Zacht gebreid katoen dat een beetje rekt. Altijd strak, nooit strijken." },
      { slug: "percale", title: "Percale hoeslakens", intro: "Glad geweven katoen dat koel en fris aanvoelt." },
      { slug: "satijn", title: "Satijnen hoeslakens", intro: "Katoensatijn met een zachte glans voor een luxe bed." },
      { slug: "waterdicht", title: "Waterdichte hoeslakens", intro: "Beschermt je matras tegen vocht en blijft toch zacht." },
    ],
  },
  {
    slug: "kussenslopen",
    title: "Kussenslopen",
    singular: "kussensloop",
    intro: "Losse kussenslopen per twee, om je bed compleet te maken.",
  },
  {
    slug: "hoofdkussens",
    title: "Hoofdkussens",
    singular: "hoofdkussen",
    intro: "Van zacht en vol tot stevig en orthopedisch. Kom gerust voelen in de winkel.",
  },
  {
    slug: "oplegmatrassen",
    title: "Oplegmatrassen",
    singular: "oplegmatras",
    intro: "Een extra laag op je matras voor meer comfort en een koeler bed.",
  },
  {
    slug: "bad-en-beauty",
    title: "Bad en beauty",
    singular: "product",
    intro: "Zachte badjassen, satijnen beauty sets en handige vernevelaars.",
  },
  {
    slug: "gift-vouchers",
    title: "Gift vouchers",
    singular: "gift voucher",
    intro: "Een fysieke cadeaukaart voor een heerlijke nachtrust. Haal hem op in de winkel.",
  },
];

const m = (productId: number, color: string, hex: string): Member => ({ productId, color, hex });

export const FAMILIES: Family[] = [
  // Lakensets
  {
    slug: "bamboekatoen-lakenset",
    title: "Bamboekatoen lakenset",
    category: "lakensets",
    tagline: "Vierdelige set van bamboe en katoen: ademend en zacht.",
    highlights: ["Bovenlaken, hoeslaken en 2 kussenslopen", "Mix van bamboe en organisch katoen", "In drie kleuren"],
    includes: "Bovenlaken, hoeslaken (30 cm hoekhoogte) en 2 kussenslopen van 50 × 70 cm",
    members: [m(19057, "Cloud White", "#f3f1ec"), m(20559, "Desert Brown", "#8f6a4f"), m(20518, "Ocean Teal", "#2f6b70")],
  },
  // Dekbedden
  {
    slug: "deluxe-percale-dekbedset",
    title: "Deluxe Katoen Percale Dekbedset",
    category: "dekbedden",
    tagline: "Zacht katoen en luchtig comfort voor warme nachten.",
    highlights: ["2 bijpassende kussenslopen inbegrepen", "Buitenkant van 100% katoen", "In Beige en Taupe Bruin"],
    members: [m(23163, "", "")],
  },
  {
    slug: "cryotex-cooling-dekbed",
    title: "CryoTex© Cooling Dekbed",
    category: "dekbedden",
    tagline: "Licht verkoelend dekbed, zijdezacht aan de huid.",
    highlights: ["Koel aanvoelende CryoTex© stof", "Licht en luchtig", "OEKO-TEX® Standard 100"],
    members: [m(20584, "", "")],
  },
  {
    slug: "hoteldekbed-percale",
    title: "Hoteldekbed Percale Katoen",
    category: "dekbedden",
    tagline: "Vol en zacht, met een tijk van 100% percale katoen.",
    highlights: ["Tijk van 100% percale katoen", "Royale vulling, echt hotelgevoel", "Gelijkmatig doorgestikt"],
    members: [m(22381, "", "")],
  },
  {
    slug: "bamboe-touch-dekbed",
    title: "Bamboe Touch Dekbed",
    category: "dekbedden",
    tagline: "Iets warmer dekbed, fijn in een slaapkamer met airco.",
    highlights: ["Zachte tijk met bamboe touch", "Warmteklasse 2", "Luchtige holle vezel"],
    members: [m(5872, "", "")],
  },
  // Dekbedovertrekken
  {
    slug: "washed-katoen-dekbedovertrek",
    title: "Washed katoenen dekbedovertrek",
    category: "dekbedovertrekken",
    tagline: "Gewassen katoen met een zachte, ontspannen uitstraling.",
    highlights: ["100% gewassen katoen", "2 kussenslopen inbegrepen", "In vier kleuren"],
    members: [m(18868, "Wit", "#f6f4ef"), m(22369, "Taupe", "#8b7a69"), m(18877, "Blauw", "#5f7fa3"), m(18884, "Groen", "#6f8a6c")],
  },
  {
    slug: "hotel-brata-dekbedovertrek",
    title: "Hotel Brata dekbedovertrek",
    category: "dekbedovertrekken",
    tagline: "Percale katoen met een stijlvol hoteldessin.",
    highlights: ["100% katoen percale", "2 kussenslopen met hotelsluiting", "Extra lange instopstrook"],
    members: [m(22362, "", "")],
  },
  {
    slug: "katoensatijn-dekbedovertrek",
    title: "Katoensatijn dekbedovertrek met print",
    category: "dekbedovertrekken",
    tagline: "Soepel katoensatijn met een subtiele glans.",
    highlights: ["100% katoensatijn", "2 kussenslopen inbegrepen", "Kreuk en strijkvrij"],
    members: [m(22301, "Isabella bloemen", "#3b3550"), m(22298, "Edvard blauw", "#3e5f8a")],
  },
  {
    slug: "uni-satin-dekbedovertrek",
    title: "Uni Satin dekbedovertrek",
    category: "dekbedovertrekken",
    tagline: "Effen wit satijn, rustig en chic.",
    highlights: ["Effen wit", "2 kussenslopen inbegrepen", "Zachte glans"],
    members: [m(7378, "Wit", "#f7f6f2")],
  },
  {
    slug: "durk-dekbedovertrek",
    title: "Durk katoenen dekbedovertrek",
    category: "dekbedovertrekken",
    tagline: "Dubbelzijdig katoen, twee looks in één.",
    highlights: ["100% katoen", "Dubbelzijdig design", "2 kussenslopen inbegrepen"],
    members: [m(18897, "Groen", "#5d7560")],
  },
  {
    slug: "berlin-dekbedovertrek",
    title: "Berlin dekbedovertrek",
    category: "dekbedovertrekken",
    tagline: "Licht en ademend, met een subtiel reliëf.",
    highlights: ["Micropercal", "2 kussenslopen inbegrepen", "Voordelige keuze"],
    members: [m(10416, "Wit", "#f4f3ef")],
  },
  {
    slug: "dessin-dekbedovertrek",
    title: "Dekbedovertrek met dessin",
    category: "dekbedovertrekken",
    tagline: "Vrolijk dessin, nu voordelig.",
    highlights: ["Kussensloop inbegrepen", "Makkelijk in onderhoud", "Ook voor eenpersoonsbed"],
    members: [m(5892, "Bianco", "#e9e5dc"), m(4882, "Breccia", "#e7b8c3"), m(4893, "Nero", "#2c6f73")],
  },
  // Hoeslakens
  {
    slug: "jersey-hoeslaken",
    title: "Jersey hoeslaken",
    category: "hoeslakens",
    type: "jersey",
    tagline: "Zacht gebreid katoen dat altijd strak om je matras zit.",
    highlights: ["100% gebreid katoen", "Rekbaar en kreukvrij, nooit strijken", "In negen kleuren"],
    related: ["double-jersey-hoeslaken", "percale-hoeslaken"],
    members: [
      m(7431, "Wit", "#f7f6f2"),
      m(18920, "Grijs", "#a2a19d"),
      m(4423, "Roze", "#e6aab9"),
      m(4428, "Rood", "#b3322f"),
      m(4433, "Paars", "#6e5189"),
      m(10278, "Pastel blauw", "#a9c5df"),
      m(4418, "Blauw", "#3c6cae"),
      m(4438, "Groen", "#4f7c5b"),
      m(4443, "Bruin", "#7a5a45"),
    ],
  },
  {
    slug: "double-jersey-hoeslaken",
    title: "Double jersey hoeslaken",
    category: "hoeslakens",
    type: "jersey",
    tagline: "Dubbel gebreid: dikker, zwaarder en extra zacht.",
    highlights: ["Dubbel gebreid katoen, 220 gram", "Extra dikke stof", "Rekbaar en kreukvrij"],
    related: ["jersey-hoeslaken"],
    members: [m(7571, "Rood", "#a92d2c"), m(7557, "Groen", "#46704f")],
  },
  {
    slug: "percale-hoeslaken",
    title: "Percale hoeslaken",
    category: "hoeslakens",
    type: "percale",
    tagline: "Glad katoen dat koel en fris aanvoelt.",
    highlights: ["100% glad katoen", "Hoekhoogte 30 cm", "Koel op warme nachten"],
    related: ["jersey-hoeslaken", "satijn-hoeslaken"],
    members: [m(18854, "Wit", "#f7f6f2"), m(18834, "Grijs", "#9d9c98"), m(18860, "Blauw", "#4f74a8")],
  },
  {
    slug: "satijn-hoeslaken",
    title: "Satijnen hoeslaken",
    category: "hoeslakens",
    type: "satijn",
    tagline: "Katoensatijn met een zachte glans.",
    highlights: ["100% katoensatijn", "Kreuk en strijkvrij", "OEKO-TEX® Standard 100"],
    related: ["percale-hoeslaken"],
    members: [m(10324, "Donker groen", "#2f4a3b"), m(5249, "Roze", "#e3b3bd"), m(5223, "Bruin", "#7b5b47")],
  },
  {
    slug: "waterdicht-hoeslaken",
    title: "Waterdicht hoeslaken",
    category: "hoeslakens",
    type: "waterdicht",
    tagline: "Beschermt je matras tegen vocht, voelt zacht als jersey.",
    highlights: ["Bovenkant van katoenjersey", "100% waterdichte onderlaag", "Voor matrassen tot 40 cm"],
    members: [m(18914, "Wit", "#f7f6f2")],
  },
  // Kussenslopen
  {
    slug: "katoensatijn-kussenslopen",
    title: "Katoensatijn kussenslopen",
    category: "kussenslopen",
    tagline: "Twee zachte kussenslopen met een lichte glans.",
    highlights: ["Per twee stuks", "100% katoensatijn", "In zeven kleuren"],
    members: [
      m(22408, "Wit", "#f7f6f2"),
      m(18939, "Creme", "#efe5cf"),
      m(18931, "Taupe", "#8b7a69"),
      m(18934, "Antraciet", "#3d3f42"),
      m(22406, "Zwart", "#1d1c1b"),
      m(22410, "Roze", "#e8b5c0"),
      m(18937, "Donker groen", "#2f4a3b"),
    ],
  },
  {
    slug: "katoen-kussenslopen",
    title: "Katoenen kussenslopen",
    category: "kussenslopen",
    tagline: "Eenvoudig wit katoen, per twee stuks.",
    highlights: ["Per twee stuks", "100% katoen", "Past bij elk bed"],
    members: [m(7540, "Wit", "#f7f6f2")],
  },
  // Hoofdkussens
  {
    slug: "hotel-verenkussen",
    title: "Hotel Verenkussen",
    category: "hoofdkussens",
    tagline: "Zachte buitenkamers en een stevige kern van veren.",
    highlights: ["50 × 70 cm", "Tijk van 100% percale katoen", "Medium tot stevig"],
    members: [m(23160, "", "")],
  },
  {
    slug: "cryotex-memory-foam-kussen",
    title: "CryoTex© Memory Foam Kussen",
    category: "hoofdkussens",
    tagline: "Past zich aan je houding aan, met een verkoelende hoes.",
    highlights: ["Hoogte zelf aan te passen", "Verkoelende hoes", "50 × 70 cm"],
    members: [m(19021, "", "")],
  },
  {
    slug: "cryotex-orthiflex-kussen",
    title: "CryoTex© OrthiFlex Kussen",
    category: "hoofdkussens",
    tagline: "Orthopedisch kussen met drie lagen die je zelf kiest.",
    highlights: ["3 lagen traagschuim", "Verkoelende hoes", "Medium tot stevig"],
    members: [m(23161, "", "")],
  },
  {
    slug: "3d-sense-kussen",
    title: "3D Sense Cotton Kussen",
    category: "hoofdkussens",
    tagline: "Percale katoen met een ventilatieband rondom.",
    highlights: ["Percale katoen", "Ventilatieband voor frisse lucht", "Medium ondersteuning"],
    members: [m(23162, "", "")],
  },
  // Oplegmatrassen
  {
    slug: "verkoelend-oplegmatras",
    title: "Verkoelend Qmax oplegmatras",
    category: "oplegmatrassen",
    tagline: "Een koele, zachte laag boven op je matras.",
    highlights: ["Koel aanvoelende toplaag", "Blijft liggen met elastische hoekbanden", "Wasbaar"],
    members: [m(18903, "", "")],
  },
  // Bad en beauty
  {
    slug: "badjas-soft-terry",
    title: "Badjas Soft Terry",
    category: "bad-en-beauty",
    tagline: "Zachte badstof badjas voor na het douchen.",
    highlights: ["Zachte badstof", "Droogt snel", "Voor dames en heren"],
    members: [m(7542, "Wit", "#f7f6f2")],
  },
  {
    slug: "satijnen-beauty-set",
    title: "Satijnen beauty set",
    category: "bad-en-beauty",
    tagline: "Vierdelige set van satijn, mooi om cadeau te geven.",
    highlights: ["Kussensloop, oogmasker, scrunchie en heatless curler", "Zacht voor haar en huid", "In wit en roze"],
    members: [m(7518, "Wit", "#f7f6f2"), m(7505, "Roze", "#e8b5c0")],
  },
  {
    slug: "draagbare-vernevelaar",
    title: "Draagbare vernevelaar",
    category: "bad-en-beauty",
    tagline: "Compacte vernevelaar voor thuis en onderweg.",
    highlights: ["Klein en licht", "Stil in gebruik", "Ook in een kinderuitvoering"],
    members: [m(6500, "Standaard", "#dfe7ee"), m(6507, "Kids", "#f2c94c")],
  },
  // Gift vouchers
  {
    slug: "gift-voucher",
    title: "SleepStore Gift Voucher",
    category: "gift-vouchers",
    tagline: "Geef een heerlijke nachtrust cadeau.",
    highlights: ["Fysieke cadeaukaart", "$50, $100 of $150", "Ophalen in de winkel"],
    members: [m(23101, "", "")],
  },
];

export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const familiesIn = (category: CategorySlug, type?: string) => FAMILIES.filter((f) => f.category === category && (!type || f.type === type));
export const familyOfProduct = (productId: number) => FAMILIES.find((f) => f.members.some((mm) => mm.productId === productId));
export const getFamily = (slug: string) => FAMILIES.find((f) => f.slug === slug);
export const ALL_PRODUCT_IDS = FAMILIES.flatMap((f) => f.members.map((mm) => mm.productId));
