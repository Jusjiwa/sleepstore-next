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
  /** Adres van dit product op de site: gelijk aan de slug op de huidige sleepstore.sr, voor Google. */
  slug: string;
}

/** Zo kies je een kleur: bolletjes bij effen kleuren op klein textiel, fototegels bij groter textiel. */
export type Kleurkeuze = "bolletjes" | "fototegels";

/** Onderdelen van een opgemaakt bed. Aanbevelingen in de winkelmand tonen nooit iets wat al in de mand zit. */
export type Deel = "hoeslaken" | "bovenlaken" | "slopen" | "dekbed" | "overtrek" | "bescherming" | "topper" | "hoofdkussen";

/** Waar de maat over gaat: het matras (hoeslaken, lakenset) of het dekbed (dekbed, overtrek). */
export type Maatsoort = "matras" | "dekbed";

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
  kleurkeuze?: Kleurkeuze;
  /**
   * "samen": één pagina en één kaart voor alle kleuren; de andere slugs verwijzen door met ?kleur=.
   * "eigen": elke kleur heeft een eigen kaart en een eigen pagina (lakensets en sierkussens, zo staan ze in Paper).
   */
  kleurpagina?: "eigen" | "samen";
  /** Korte naam in de filter op de categoriepagina. Dat is een filter, geen productnaam. */
  filter?: string;
  delen?: Deel[];
  maatsoort?: Maatsoort;
  /** Alleen bij kussens: de aantallen die de klant mag kiezen. Andere bundels uit WooCommerce tonen we niet. */
  aantallen?: number[];
}

/** Alle categorieën van de winkel, ook die nog niet in WooCommerce staan. */
export type CategorieSlug = CategorySlug | "sierkussens";

/** Een familie zoals de nieuwe catalogus hem leest: een lid zonder WooCommerce ID bestaat daar nog niet. */
export interface WinkelFamilie extends Omit<Family, "category" | "members"> {
  category: CategorieSlug;
  members: (Omit<Member, "productId"> & { productId: number | null })[];
  /** Ontwerpgegevens uit Paper voor leden zonder WooCommerce ID. Alleen zichtbaar in de demo, nooit te koop. */
  ontwerp?: { optie: string; waarden: { naam: string; prijsUsdCents: number }[] };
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

const m = (productId: number, color: string, hex: string, slug: string): Member => ({ productId, color, hex, slug });

export const FAMILIES: Family[] = [
  // Lakensets. Volgorde van de kaarten en kleuren volgens Paper.
  {
    slug: "bamboekatoen-lakenset",
    title: "Bamboekatoen lakenset",
    category: "lakensets",
    tagline: "Complete lakenset van bamboe en katoen, zacht en ademend.",
    highlights: ["Bovenlaken, hoeslaken en 2 kussenslopen", "Mix van bamboe en organisch katoen", "In drie kleuren"],
    includes: "Bovenlaken, hoeslaken en 2 kussenslopen van 50 × 70 cm",
    kleurkeuze: "fototegels",
    kleurpagina: "eigen",
    delen: ["hoeslaken", "bovenlaken", "slopen"],
    maatsoort: "matras",
    members: [
      m(20559, "Desert Brown", "#8F6A4F", "signature-4-delige-beddengoedset-desert-brown"),
      m(20518, "Ocean Teal", "#2F6B70", "signature-4-delige-beddengoedset-ocean-teal"),
      m(19057, "Cloud White", "#F3F1EC", "4-delige-beddengoedset-bamboe-katoen-cloud-white"),
    ],
  },
  // Dekbedden
  {
    slug: "cryotex-cooling-dekbed",
    title: "Cooling Dekbed",
    category: "dekbedden",
    tagline: "Licht verkoelend dekbed dat koel aanvoelt op je huid.",
    highlights: ["Koel aan beide kanten door CryoTex©", "Licht en dun", "Geen overtrek nodig"],
    delen: ["dekbed"],
    maatsoort: "dekbed",
    members: [m(20584, "", "", "cryotex-cooling-comforter")],
  },
  {
    slug: "deluxe-percale-dekbedset",
    title: "Deluxe Katoen Percale Dekbedset",
    category: "dekbedden",
    tagline: "Katoenen dekbed met twee bijpassende kussenslopen.",
    highlights: ["2 bijpassende kussenslopen inbegrepen", "Buitenkant van 100% percale katoen", "In Beige en Taupe Bruin"],
    kleurkeuze: "fototegels",
    delen: ["dekbed", "slopen"],
    maatsoort: "dekbed",
    members: [m(23163, "", "", "deluxe-katoen-percale-dekbedset")],
  },
  {
    slug: "bamboe-touch-dekbed",
    title: "Bamboe Touch Dekbed",
    category: "dekbedden",
    tagline: "Iets warmer dekbed, fijn in een slaapkamer met airco.",
    highlights: ["Buitenkant voelt zacht aan", "Warmteklasse 2", "Vulling van holle vezels"],
    delen: ["dekbed"],
    maatsoort: "dekbed",
    members: [m(5872, "", "", "dekbed-bamboe-touch")],
  },
  {
    slug: "hoteldekbed-percale",
    title: "Hoteldekbed Percale Katoen",
    category: "dekbedden",
    tagline: "Vol en zacht, met een tijk van 100% percale katoen.",
    highlights: ["Tijk van 100% percale katoen", "Volle vulling van holle vezels", "Warmteklasse 2"],
    delen: ["dekbed"],
    maatsoort: "dekbed",
    members: [m(22381, "", "", "hoteldekbed-percale-katoen")],
  },
  // Dekbedovertrekken
  {
    slug: "washed-katoen-dekbedovertrek",
    title: "Dekbedovertrek Washed",
    category: "dekbedovertrekken",
    tagline: "Gewassen katoen met een zachte, ontspannen uitstraling.",
    highlights: ["100% gewassen katoen", "2 kussenslopen inbegrepen", "Strijken niet nodig"],
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [
      m(18868, "Wit", "#F7F6F2", "dekbedovertrek-katoen-washed-wit"),
      m(18884, "Groen", "#4F7C5B", "dekbedovertrek-katoen-washed-groen"),
      m(18877, "Blauw", "#4F74A8", "dekbedovertrek-katoen-washed-blauw"),
    ],
  },
  {
    slug: "stone-washed-taupe-dekbedovertrek",
    title: "Dekbedovertrek Stone Washed Taupe",
    category: "dekbedovertrekken",
    tagline: "Gewassen katoen, zacht en met een natuurlijke kreuk.",
    highlights: ["100% gewassen katoen", "2 kussenslopen inbegrepen", "Strijken niet nodig"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(22369, "", "", "stone-washed-taupe-katoenen-dekbedovertrek")],
  },
  {
    slug: "hotel-brata-dekbedovertrek",
    title: "Dekbedovertrek Hotel Brata Percale",
    category: "dekbedovertrekken",
    tagline: "Percale katoen met een stijlvol hoteldessin.",
    highlights: ["100% katoen percale", "2 kussenslopen met hotelsluiting", "Extra lange instopstrook"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(22362, "", "", "hotel-brata-katoen-percale-dekbedovertrek")],
  },
  {
    slug: "isabella-dekbedovertrek",
    title: "Dekbedovertrek Isabella Flowers",
    category: "dekbedovertrekken",
    tagline: "Soepel katoensatijn met een subtiele glans.",
    highlights: ["100% katoensatijn", "2 kussenslopen inbegrepen", "Zachte glans"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(22301, "", "", "isabella-katoen-satijn-dekbedovertrek-flowers")],
  },
  {
    slug: "edvard-dekbedovertrek",
    title: "Dekbedovertrek Edvard Blauw",
    category: "dekbedovertrekken",
    tagline: "Soepel katoensatijn met een subtiele glans.",
    highlights: ["100% katoensatijn", "2 kussenslopen inbegrepen", "Zachte glans"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(22298, "", "", "edvard-katoen-satijn-dekbedovertrek-blauw")],
  },
  {
    slug: "uni-satin-dekbedovertrek",
    title: "Dekbedovertrek Uni Satin Wit",
    category: "dekbedovertrekken",
    tagline: "Effen wit satijn, rustig en chic.",
    highlights: ["Effen wit", "2 kussenslopen inbegrepen", "Zachte glans"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(7378, "", "", "dekbedovertrek-uni-satin-wit")],
  },
  {
    slug: "berlin-dekbedovertrek",
    title: "Dekbedovertrek Berlin Wit",
    category: "dekbedovertrekken",
    tagline: "Licht en zacht, met een subtiel reliëf.",
    highlights: ["Zachte microvezel", "2 kussenslopen inbegrepen", "Snel droog"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(10416, "", "", "dekbedovertrek-berlin-wit")],
  },
  {
    slug: "bianco-dekbedovertrek",
    title: "Dekbedovertrek Bianco",
    category: "dekbedovertrekken",
    tagline: "Katoensatijn met een vrolijk dessin.",
    highlights: ["100% katoensatijn", "Kussensloop inbegrepen", "Ook voor een eenpersoonsbed"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(5892, "", "", "dekbedovertrek-bianco-wit")],
  },
  {
    slug: "breccia-dekbedovertrek",
    title: "Dekbedovertrek Breccia",
    category: "dekbedovertrekken",
    tagline: "Katoensatijn met een vrolijk dessin.",
    highlights: ["100% katoensatijn", "Kussensloop inbegrepen", "Ook voor een eenpersoonsbed"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(4882, "", "", "dekbedovertrek-breccia-roze")],
  },
  {
    slug: "nero-dekbedovertrek",
    title: "Dekbedovertrek Nero",
    category: "dekbedovertrekken",
    tagline: "Katoensatijn met een vrolijk dessin.",
    highlights: ["100% katoensatijn", "Kussensloop inbegrepen", "Ook voor een eenpersoonsbed"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(4893, "", "", "dekbedovertrek-nero-turquoise")],
  },
  {
    slug: "durk-dekbedovertrek",
    title: "Dekbedovertrek Katoen Durk",
    category: "dekbedovertrekken",
    tagline: "Dubbelzijdig katoen, twee looks in één.",
    highlights: ["100% katoen", "Dubbelzijdig design", "2 kussenslopen inbegrepen"],
    delen: ["overtrek", "slopen"],
    maatsoort: "dekbed",
    members: [m(18897, "", "", "dekbedovertrek-katoen-durk")],
  },
  // Hoeslakens. De kleuren staan in de volgorde van de webwinkel.
  {
    slug: "jersey-hoeslaken",
    title: "Jersey hoeslaken",
    category: "hoeslakens",
    type: "jersey",
    tagline: "Zacht gebreid katoen dat strak om je matras zit.",
    highlights: ["Zacht gebreid katoen", "Rekt mee en blijft strak", "Strijken niet nodig"],
    filter: "Jersey",
    related: ["double-jersey-hoeslaken", "percale-hoeslaken"],
    delen: ["hoeslaken"],
    maatsoort: "matras",
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    members: [
      m(7431, "Wit", "#F7F5F0", "hoeslaken-jersey-wit"),
      m(4433, "Paars", "#573F61", "hoeslaken-jersey-paars"),
      m(4428, "Rood", "#961713", "hoeslaken-jersey-rood"),
      m(4423, "Roze", "#D07E87", "hoeslaken-jersey-roze"),
      m(4418, "Blauw", "#49628B", "hoeslaken-jersey-blauw"),
      m(18920, "Grijs", "#939391", "hoeslaken-jersey-katoen-grijs"),
      m(4438, "Groen", "#1B402F", "hoeslaken-jersey-groen"),
      m(10278, "Pastel Blauw", "#B2CCC3", "hoeslaken-jersey-pastel-blauw"),
      m(4443, "Bruin", "#52413C", "hoeslaken-jersey-bruin"),
    ],
  },
  {
    slug: "double-jersey-hoeslaken",
    title: "Double Jersey hoeslaken",
    category: "hoeslakens",
    type: "jersey",
    tagline: "Dubbel gebreid: dikker, steviger en zacht.",
    highlights: ["Dubbel gebreid katoen, 220 gram", "Extra dikke stof", "Strijken niet nodig"],
    filter: "Double jersey",
    related: ["jersey-hoeslaken"],
    delen: ["hoeslaken"],
    maatsoort: "matras",
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    members: [
      m(7571, "Rood", "#A92D2C", "hoeslaken-double-jersey-rood"),
      m(7557, "Groen", "#46704F", "hoeslaken-double-jersey-groen"),
    ],
  },
  {
    slug: "percale-hoeslaken",
    title: "Percale hoeslaken",
    category: "hoeslakens",
    type: "percale",
    tagline: "Glad katoen dat koel en fris aanvoelt.",
    highlights: ["100% glad katoen", "Voor matrassen tot 30 cm hoog", "Koel op warme nachten"],
    filter: "Percale",
    related: ["jersey-hoeslaken", "satijn-hoeslaken"],
    delen: ["hoeslaken"],
    maatsoort: "matras",
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    members: [
      m(18854, "Wit", "#F7F5F0", "hoeslaken-glad-katoen-wit"),
      m(18834, "Grijs", "#9D9C98", "hoeslaken-glad-katoen-grijs"),
      m(18860, "Blauw", "#4F74A8", "hoeslaken-glad-katoen-blauw"),
    ],
  },
  {
    slug: "satijn-hoeslaken",
    title: "Katoen Satijn hoeslaken",
    category: "hoeslakens",
    type: "satijn",
    tagline: "Katoensatijn met een zachte glans.",
    highlights: ["100% katoensatijn", "Zachte glans", "Voor matrassen tot 30 cm hoog"],
    filter: "Satijn",
    related: ["percale-hoeslaken"],
    delen: ["hoeslaken"],
    maatsoort: "matras",
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    members: [
      m(10324, "Donkergroen", "#2F4A3B", "hoeslaken-satijn-donker-groen"),
      m(5249, "Roze", "#E3B3BD", "hoeslaken-satijn-roze"),
      m(5223, "Bruin", "#7B5B47", "hoeslaken-satijn-bruin"),
    ],
  },
  {
    slug: "waterdicht-hoeslaken",
    title: "Waterdicht hoeslaken",
    category: "hoeslakens",
    type: "waterdicht",
    tagline: "Beschermt je matras tegen vocht, voelt zacht als jersey.",
    highlights: ["Bovenkant van katoenen jersey", "Waterdichte onderlaag", "Strijken niet nodig"],
    filter: "Waterdicht",
    delen: ["bescherming"],
    maatsoort: "matras",
    members: [m(18914, "", "", "waterdichte-molton-hoeslaken")],
  },
  // Kussenslopen
  {
    slug: "katoen-kussenslopen",
    title: "Kussensloop Katoen",
    category: "kussenslopen",
    tagline: "Eenvoudig wit katoen, per twee stuks.",
    highlights: ["Per twee stuks", "100% katoen", "Past bij elk bed"],
    delen: ["slopen"],
    members: [m(7540, "", "", "kussensloop-katoen-wit")],
  },
  {
    slug: "katoensatijn-kussenslopen",
    title: "Kussensloop Katoen Satijn",
    category: "kussenslopen",
    tagline: "Twee zachte kussenslopen met een lichte glans.",
    highlights: ["Per twee stuks", "100% katoensatijn", "In zeven kleuren"],
    kleurkeuze: "bolletjes",
    kleurpagina: "samen",
    delen: ["slopen"],
    members: [
      m(22408, "Wit", "#F7F6F2", "satijnen-kussenslopen-set-wit"),
      m(18939, "Crème", "#EFE6D2", "satijnen-kussenslopen-set-creme"),
      m(18931, "Taupe", "#9A8C7E", "satijnen-kussenslopen-set-taupe"),
      m(22410, "Roze", "#E6AAB9", "satijnen-kussenslopen-set-roze"),
      m(18937, "Donkergroen", "#2F4A3C", "satijnen-kussenslopen-set-donker-groen"),
      m(18934, "Antraciet", "#4A4A4A", "satijnen-kussenslopen-set-antraciet"),
      m(22406, "Zwart", "#1F1F1F", "satijnen-kussenslopen-set-zwart"),
    ],
  },
  // Hoofdkussens
  {
    slug: "cryotex-orthiflex-kussen",
    title: "OrthiFlex Pillow",
    category: "hoofdkussens",
    tagline: "Orthopedisch hoofdkussen met drie lagen die je zelf kiest.",
    highlights: ["Drie losse lagen traagschuim", "Verkoelende hoes", "Medium tot stevig"],
    delen: ["hoofdkussen"],
    aantallen: [1, 2],
    members: [m(23161, "", "", "cryotex-orthiflex-pillow")],
  },
  {
    slug: "cryotex-memory-foam-kussen",
    title: "Memory Foam Pillow",
    category: "hoofdkussens",
    tagline: "Memory foam kussen waarvan je zelf de dikte bepaalt.",
    highlights: ["Hoogte zelf aan te passen", "Verkoelende hoes", "50 × 70 cm"],
    delen: ["hoofdkussen"],
    aantallen: [1, 2],
    members: [m(19021, "", "", "cryotex-cooling-pillow")],
  },
  {
    slug: "3d-sense-kussen",
    title: "3D Sense Pillow",
    category: "hoofdkussens",
    tagline: "Luchtig hoofdkussen van percale katoen met ventilatieband.",
    highlights: ["Percale katoen", "Ventilatieband voor frisse lucht", "Medium ondersteuning"],
    delen: ["hoofdkussen"],
    aantallen: [1, 2, 4],
    members: [m(23162, "", "", "3d-sense-cotton-pillow")],
  },
  {
    slug: "hotel-verenkussen",
    title: "Hotel Verenkussen",
    category: "hoofdkussens",
    tagline: "Hoofdkussen met een kern van ganzenveren en zachte buitenkamers.",
    highlights: ["50 × 70 cm", "Tijk van 100% percale katoen", "Medium tot stevig"],
    delen: ["hoofdkussen"],
    aantallen: [1],
    members: [m(23160, "", "", "hotel-verenkussen")],
  },
  // Oplegmatrassen en bad en beauty: staan in de winkel, niet in het ontwerp van V1.
  {
    slug: "verkoelend-oplegmatras",
    title: "Verkoelend Qmax oplegmatras",
    category: "oplegmatrassen",
    tagline: "Een koele, zachte laag boven op je matras.",
    highlights: ["Koel aanvoelende toplaag", "Blijft liggen met elastische hoekbanden", "Wasbaar"],
    delen: ["topper"],
    maatsoort: "matras",
    members: [m(18903, "", "", "verkoelend-qmax-oplegmatras")],
  },
  {
    slug: "badjas-soft-terry",
    title: "Badjas Soft Terry",
    category: "bad-en-beauty",
    tagline: "Zachte badstof badjas voor na het douchen.",
    highlights: ["Zachte badstof", "Neemt goed vocht op", "Voor dames en heren"],
    members: [m(7542, "", "", "badjas-soft-terry-wit")],
  },
  {
    slug: "satijnen-beauty-set",
    title: "Satijnen beauty set",
    category: "bad-en-beauty",
    tagline: "Vierdelige set van satijn, mooi om cadeau te geven.",
    highlights: ["Kussensloop, oogmasker, scrunchie en heatless curler", "Zacht voor haar en huid", "In wit en roze"],
    kleurkeuze: "bolletjes",
    kleurpagina: "eigen",
    members: [
      m(7518, "Wit", "#F7F6F2", "beauty-set-wit"),
      m(7505, "Roze", "#E8B5C0", "beauty-set-roze"),
    ],
  },
  {
    slug: "draagbare-vernevelaar",
    title: "Draagbare vernevelaar",
    category: "bad-en-beauty",
    tagline: "Compacte vernevelaar voor thuis en onderweg.",
    highlights: ["Klein en licht", "Stil in gebruik", "Ook in een kinderuitvoering"],
    members: [m(6500, "", "", "draagbare-vernevelaar")],
  },
  {
    slug: "draagbare-vernevelaar-kids",
    title: "Draagbare vernevelaar Kids",
    category: "bad-en-beauty",
    tagline: "Compacte vernevelaar, gemaakt voor kinderen.",
    highlights: ["Klein en licht", "Stil in gebruik", "Kies uit drie kleuren"],
    kleurkeuze: "fototegels",
    members: [m(6507, "", "", "draagbare-vernevelaar-kids")],
  },
  // Gift vouchers
  {
    slug: "gift-voucher",
    title: "Gift voucher",
    category: "gift-vouchers",
    tagline: "Geef een heerlijke nachtrust cadeau.",
    highlights: ["Fysieke cadeaukaart", "$50, $100 of $150", "Ophalen in de winkel"],
    members: [m(23101, "", "", "gift-vouchers")],
  },
];

/**
 * LET OP: bestaat nog niet in WooCommerce (gecontroleerd op 2 januari 2027 in de openbare Store API). Alles hieronder is
 * ontwerpdata uit Paper: alleen zichtbaar in de demo, gemarkeerd als notConfigured en nooit te koop. Staan de producten in
 * de winkel, vul dan per kleur het WooCommerce product ID in; prijs, voorraad en vulling komen daarna vanzelf uit de winkel.
 */
export const SIERKUSSENS: WinkelFamilie = {
  slug: "sierkussen",
  title: "Sierkussen",
  category: "sierkussens",
  tagline: "Luxe sierkussen van Dutch Caribbean Bedding, compleet met vulling.",
  highlights: ["Luxe toevoeging aan je slaapkamer", "Afneembare, hoogwaardige hoes", "Met holle vezel of Donszacht"],
  kleurkeuze: "fototegels",
  kleurpagina: "eigen",
  ontwerp: { optie: "Vulling", waarden: [{ naam: "Holle vezel", prijsUsdCents: 3500 }, { naam: "Donszacht", prijsUsdCents: 4200 }] },
  members: [
    { productId: null, color: "Terracotta", hex: "", slug: "sierkussen-terracotta" },
    { productId: null, color: "Groen", hex: "", slug: "sierkussen-groen" },
    { productId: null, color: "Olijf", hex: "", slug: "sierkussen-olijf" },
    { productId: null, color: "Blauw", hex: "", slug: "sierkussen-blauw" },
    { productId: null, color: "Lichtgrijs", hex: "", slug: "sierkussen-lichtgrijs" },
    { productId: null, color: "Grijs Jacquard", hex: "", slug: "sierkussen-grijs-jacquard" },
    { productId: null, color: "Blauw Jacquard", hex: "", slug: "sierkussen-blauw-jacquard" },
    { productId: null, color: "Crème Jacquard", hex: "", slug: "sierkussen-creme-jacquard" },
  ],
};

/** Alles wat de winkel toont, in de volgorde van Paper. */
export const WINKEL_FAMILIES: WinkelFamilie[] = [...FAMILIES, SIERKUSSENS];

/** "Crème Jacquard" wordt "creme-jacquard", "160/180 × 200 cm" wordt "160-180x200", "$50" wordt "50". */
export const sleutel = (tekst: string) =>
  tekst
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s*[×x]\s*(?=\d)/g, "x")
    .replace(/\s*cm\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export const getCategory = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const familiesIn = (category: CategorySlug, type?: string) => FAMILIES.filter((f) => f.category === category && (!type || f.type === type));
export const familyOfProduct = (productId: number): WinkelFamilie | undefined => WINKEL_FAMILIES.find((f) => f.members.some((mm) => mm.productId === productId));
export const getFamily = (slug: string) => FAMILIES.find((f) => f.slug === slug);
export const ALL_PRODUCT_IDS = WINKEL_FAMILIES.flatMap((f) => f.members.flatMap((mm) => (mm.productId === null ? [] : [mm.productId])));
