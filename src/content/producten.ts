// Teksten per product: de punten naast de foto, verhaal, specificaties en vaste rijen. Sleutel: WinkelProduct.sleutel.
// Bron: Paper (pagina 2 en 3, NU GELDIG) en de decembersite (blokken onder het koopdeel van de vier kussens en de dekbedset).
// Wat Paper niet heeft en wij zelf schreven staat op bron "eigen", met alleen feiten uit het SEO document en de winkel.
// Het blok met punten op de foto ("kijkje in het kussen") en de video's staan in src/config/extras.ts.

import { SITE } from "@/config/site";
import { bestandsnaam } from "@/lib/catalog/fotos";
import type { Foto, WinkelProduct } from "@/lib/catalog/winkel";
import { LAKENSET_MATRASHOOGTE } from "./specificaties";

/** Naam van het icoon in lucide-react, met streepjes: "flower-2". Lijndikte 1.8. */
export type Icoon =
  | "banknote" | "calendar-check" | "cloud" | "crown" | "droplets" | "expand" | "feather" | "flower-2" | "gift" | "heart" | "layers"
  | "move-vertical" | "package-check" | "person-standing" | "ruler-dimension-line" | "snowflake" | "sparkles" | "wind";

export interface Punt {
  icoon: Icoon;
  tekst: string;
}

/**
 * Foto bij een blok. `src`: eigen beeld in public/. `winkel`: foto uit WooCommerce op bestandsnaam, te vinden met
 * blokfoto(); per kleur als het product dat vraagt.
 */
export type Blokbeeld =
  | { src: string; breedte: number; hoogte: number; alt: string; /** CSS object-position, als het midden niet goed is. */ positie?: string }
  | { winkel: string | Record<string, string>; alt: string; /** Vrijstaand product: helemaal tonen, niet afsnijden. */ passend?: boolean };

export interface Verhaalblok {
  kop: string;
  tekst: string;
  /** null: er is nog geen beeld voor gekozen. */
  beeld: Blokbeeld | null;
  /** Korte clip zonder geluid in plaats van de foto. */
  clip?: { src: string; poster: string; titel: string };
}

export interface Vergelijking {
  titel: string;
  inleiding: string;
  zij: { kop: string; punten: string[] };
  wij: { kop: string; punten: string[] };
}

export interface Producttekst {
  /** Drie, bij Memory Foam vier (eigenaar, 2 januari 2027). */
  punten: [Punt, Punt, Punt] | [Punt, Punt, Punt, Punt];
  /** Alleen bij hoofdkussens: op welk aantal het label "Populair" staat. Een vaste keuze van de eigenaar, geen verkoopcijfer. */
  populair?: number;
  /** "eigen": nog niet door de eigenaar gezien. */
  bron: "paper" | "eigen";
  /** Uitklappers onder het koopdeel. Ontbreekt dit, gebruik dan WinkelProduct.specificaties (uit WooCommerce). */
  specificaties?: [string, string][];
  geschikt?: { kop: string; inleiding: string; punten: string[] };
  onderhoud?: { kop: string; alineas: string[] };
  /** Blokken met afwisselend tekst en foto op Cloud Dancer. */
  verhaal?: Verhaalblok[];
  /** Kenmerken met een eigen kop erboven (lakenset en Cooling Dekbed). */
  kenmerken?: { titel: string; blokken: Verhaalblok[] };
  /** Filmblok. Het bestand of adres van de film is nog niet aangeleverd. */
  film?: { titel: string; tekst: string; src: string | null };
  cijfers?: { titel: string; rijen: { procent: number; tekst: string }[]; bron: string };
  vergelijking?: Vergelijking;
  /** Korte toelichting bij een keuze in het koopdeel. */
  toelichting?: string;
  /** "Andere klanten bekijken ook": productslugs, in volgorde. Leeg: geen rij. */
  bekijkOok?: string[];
}

const ORTHIFLEX = "cryotex-orthiflex-pillow";
const MEMORY = "cryotex-cooling-pillow";
const SENSE = "3d-sense-cotton-pillow";
const VEREN = "hotel-verenkussen";
const DEKBEDSET = "deluxe-katoen-percale-dekbedset";
const DESERT = "signature-4-delige-beddengoedset-desert-brown";
const COOLING = "cryotex-cooling-comforter";

const ANTIALLERGISCH: Punt = { icoon: "cloud", tekst: "Antiallergisch en hypoallergeen" };
const PERCALE: Punt = { icoon: "flower-2", tekst: "100% percale katoen" };
const TWEE_SLOPEN: Punt = { icoon: "package-check", tekst: "Twee kussenslopen inbegrepen" };
const KATOENSATIJN: Punt = { icoon: "flower-2", tekst: "100% katoensatijn" };
const GLANS: Punt = { icoon: "sparkles", tekst: "Glad, met een lichte glans" };
const TOT_30: Punt = { icoon: "ruler-dimension-line", tekst: "Past om matrassen tot 30 cm" };
const GEWASSEN: [Punt, Punt, Punt] = [{ icoon: "flower-2", tekst: "100% gewassen katoen" }, TWEE_SLOPEN, { icoon: "heart", tekst: "Strijken niet nodig" }];
const SATIJNPRINT: [Punt, Punt, Punt] = [KATOENSATIJN, GLANS, TWEE_SLOPEN];
/** Bij 140 cm breed zit er één sloop bij, bij 200 en 240 cm twee. */
const DESSIN: [Punt, Punt, Punt] = [KATOENSATIJN, GLANS, { icoon: "package-check", tekst: "Kussensloop inbegrepen" }];

const KEURMERK = (naam: string) => `${naam} draagt het OEKO-TEX® STANDARD 100 keurmerk. Dit keurmerk geeft aan dat het gecertificeerde product is getest op schadelijke stoffen.`;

export const PRODUCTTEKSTEN: Record<string, Producttekst | undefined> = {
  // ---- Hoofdkussens (decembersite) ----
  "cryotex-orthiflex-kussen": {
    bron: "paper",
    punten: [{ icoon: "person-standing", tekst: "Orthopedisch, ontworpen met artsen" }, { icoon: "layers", tekst: "Drie losse lagen, zelf aan te passen" }, { icoon: "wind", tekst: "Verkoelende CryoTex© tijk" }],
    populair: 2,
    geschikt: {
      kop: "Voor wie is OrthiFlex geschikt?",
      inleiding: "OrthiFlex is bijzonder geschikt voor mensen die:",
      punten: [
        "Regelmatig wakker worden met een stijve nek of gespannen schouders.",
        "Behoefte hebben aan extra ondersteuning tijdens het slapen.",
        "Een orthopedisch of ergonomisch hoofdkussen zoeken.",
        "Voornamelijk op hun rug of zij slapen.",
        "Liever op een medium of stevig hoofdkussen slapen.",
        "Zelf de hoogte van hun hoofdkussen willen bepalen.",
        "Het snel warm krijgen tijdens het slapen.",
        "Meer aandacht willen besteden aan een gezonde slaaphouding.",
      ],
    },
    specificaties: [
      ["Merk", "Dutch Caribbean Bedding"],
      ["Afmetingen", "40 × 65 cm"],
      ["Gewicht", "Circa 1.480 gram"],
      ["Vulling", "Drie afzonderlijke traagschuimlagen"],
      ["Hoes", "Verkoelend (CryoTex©), afneembaar met rits"],
      ["Hardheid", "Medium tot stevig"],
      ["Hoogte", "Verstelbaar met de drie lagen"],
      ["Slaaphouding", "Rugslapers en zijslapers"],
      ["Certificering", "OEKO-TEX® STANDARD 100"],
    ],
    onderhoud: {
      kop: "Onderhoud en keurmerk",
      alineas: ["De buitenhoes is afneembaar met een ritssluiting. Volg altijd de onderhoudsinstructies op het waslabel. De schuimlagen mogen niet in de wasmachine.", KEURMERK("Het OrthiFlex hoofdkussen")],
    },
    verhaal: [
      {
        kop: "Ontwikkeld met medische expertise.",
        tekst: "In samenwerking met artsen ontwikkeld door Dutch Caribbean Bedding. Het orthopedische ontwerp biedt gerichte ondersteuning aan het hoofd, de nek en de schouders, bevordert een natuurlijke uitlijning van de nekwervels en helpt de druk op nek en schouders te verminderen.",
        beeld: { src: "/products/cryotex-orthiflex/sfeer-slapen.webp", breedte: 2000, hoogte: 1125, alt: "Vrouw slaapt op haar zij met haar hoofd op het OrthiFlex hoofdkussen" },
      },
      {
        kop: "Drie lagen. Steun op maat.",
        tekst: "Ieder lichaam is anders. Daarom bestaat OrthiFlex uit drie afzonderlijke traagschuimlagen, elk met een unieke functie. Pas eenvoudig de hoogte, stevigheid en ondersteuning aan op jouw lichaamsbouw en slaaphouding. Voor een optimaal persoonlijk slaapcomfort.",
        beeld: { src: "/products/cryotex-orthiflex/sfeer-lagen-aanpassen.webp", breedte: 2000, hoogte: 1125, alt: "Twee handen halen een schuimlaag uit de hoes van het OrthiFlex hoofdkussen" },
        clip: { src: "/products/cryotex-orthiflex/video-lagen.mp4", poster: "/products/cryotex-orthiflex/video-lagen-poster.webp", titel: "Een hand drukt in de drie schuimlagen van het OrthiFlex hoofdkussen" },
      },
      {
        kop: "Dubbele verkoeling. Zonder compromis.",
        tekst: "De innovatieve CryoTex© technologie combineert een ademende, verkoelende tijk met een speciaal ontwikkelde verkoelende traagschuimlaag. Beide helpen warmte af te voeren voor een fris en comfortabel slaapoppervlak, zonder in te leveren op orthopedische ondersteuning.",
        beeld: { src: "/products/cryotex-orthiflex/sfeer-verkoeling.webp", breedte: 1124, hoogte: 844, alt: "Geopende hoes van het OrthiFlex hoofdkussen met de drie schuimlagen, met de blauwe verkoelende laag bovenop" },
      },
    ],
    bekijkOok: [DEKBEDSET, VEREN, SENSE],
  },
  "cryotex-memory-foam-kussen": {
    bron: "paper",
    punten: [
      { icoon: "move-vertical", tekst: "Afstelbaar naar jouw eigen voorkeur" },
      { icoon: "person-standing", tekst: "Zorgt voor goede ondersteuning van het lichaam" },
      { icoon: "heart", tekst: "Vermindert jouw nekklachten" },
      { icoon: "wind", tekst: "Verkoelend door CryoTex©" },
    ],
    populair: 2,
    geschikt: {
      kop: "Voor wie is dit kussen geschikt?",
      inleiding: "Omdat je de vulling zelf aanpast, past dit kussen bij bijna iedereen. Ideaal als je:",
      punten: [
        "Op je zij, rug of buik slaapt: haal vulling weg of voeg toe tot de hoogte klopt.",
        "Een kussen zoekt dat zich naar de vorm van je hoofd en nek voegt.",
        "Stevige ondersteuning wilt die toch soepel en flexibel aanvoelt.",
        "Het snel warm krijgt en een verkoelende hoes prettig vindt.",
        "Twijfelt over de juiste hoogte: het kussen is verstelbaar, tot circa 20 cm.",
      ],
    },
    specificaties: [
      ["Merk", "Dutch Caribbean Bedding"],
      ["Afmetingen", "50 × 70 cm"],
      ["Hoogte", "Circa 20 cm, verstelbaar"],
      ["Tijk", "Verkoelende CryoTex© technologie"],
      ["Vulling", "100% memory foam"],
      ["Vulgewicht", "1.000 gram"],
      ["Slaaphouding", "Zij, rug en buik"],
      ["Keurmerk", "OEKO-TEX® STANDARD 100"],
    ],
    onderhoud: {
      kop: "Onderhoud en keurmerk",
      alineas: ["Buitenhoes: wassen tot maximaal 40 °C. Niet bleken, niet strijken en niet in de droger.", "Dit product is OEKO-TEX® STANDARD 100 gecertificeerd en getest op schadelijke stoffen. Het is veilig voor direct huidcontact."],
    },
    verhaal: [
      {
        kop: "Jouw kussen. Jouw comfort.",
        tekst: "Of je nu op je zij, rug of buik slaapt, je bepaalt zelf de hoogte en stevigheid van je kussen. Voeg eenvoudig wat vulling toe of haal er wat uit voor precies de ondersteuning die bij jou past.",
        beeld: { src: "/products/cryotex-cooling/sfeer-1.webp", breedte: 2000, hoogte: 1125, alt: "Lachende vrouw houdt het Memory Foam Pillow vast: wit met een blauw lijnpatroon", positie: "8% 50%" },
      },
      {
        kop: "Heerlijk verkoelende CryoTex© tijk.",
        tekst: "De speciaal ontwikkelde buitenhoes met CryoTex© technologie voelt direct koel aan en helpt lichaamswarmte af te voeren. Zo geniet je ook tijdens warme nachten van heerlijk fris slaapcomfort.",
        beeld: { src: "/products/cryotex-cooling/sfeer-2.webp", breedte: 1920, hoogte: 1440, alt: "Hand op de verkoelende buitenhoes: wit met een blauw lijnpatroon" },
      },
      {
        kop: "Ademend, veerkrachtig en hypoallergeen.",
        tekst: "De hoogwaardige memory foam vlokken vormen zich naar je hoofd en nek, terwijl er tussen de vlokken ruimte blijft voor luchtcirculatie. Het kussen is bovendien hypoallergeen en behoudt zijn veerkracht.",
        beeld: { src: "/products/cryotex-cooling/sfeer-3.webp", breedte: 1125, hoogte: 2000, alt: "Vrouw laat een handvol blauwe memory foam snippers zien uit het geopende Memory Foam Pillow", positie: "50% 68%" },
      },
    ],
    bekijkOok: [DEKBEDSET, VEREN, ORTHIFLEX],
  },
  "3d-sense-kussen": {
    bron: "paper",
    punten: [PERCALE, { icoon: "wind", tekst: "3D Sense ventilatieband" }, ANTIALLERGISCH],
    populair: 4,
    geschikt: {
      kop: "Voor wie is 3D Sense geschikt?",
      inleiding: "Dit kussen is ideaal voor iedereen die:",
      punten: [
        "Het snel warm krijgt tijdens het slapen.",
        "Houdt van een volle, zachte en veerkrachtige ligging.",
        "De voorkeur geeft aan natuurlijk percale katoen.",
        "Een ademend kussen zoekt met optimale ventilatie.",
        "Comfortabele ondersteuning zoekt zonder dat het kussen te stevig aanvoelt.",
      ],
    },
    specificaties: [
      ["Merk", "Dutch Caribbean Bedding"],
      ["Afmetingen", "50 × 70 cm"],
      ["Gewicht", "Circa 1.500 gram"],
      ["Tijk", "100% percale katoen, 300 TC"],
      ["Vulling", "Gesiliconiseerde holle vezels, hypoallergeen"],
      ["Technologie", "3D Sense ventilatieband"],
      ["Hardheid", "Medium"],
      ["Slaaphouding", "Rug, zij en buik"],
      ["Certificering", "OEKO-TEX® STANDARD 100"],
    ],
    onderhoud: { kop: "Keurmerk", alineas: [KEURMERK("Het 3D Sense Cotton hoofdkussen")] },
    verhaal: [
      {
        kop: "Optimale ventilatie. Natuurlijk slaapcomfort.",
        tekst: "De innovatieve 3D Sense ventilatieband zorgt ervoor dat lucht vrij door het hoofdkussen kan circuleren. Dit helpt warmte en vocht af te voeren, waardoor het kussen fris en comfortabel blijft aanvoelen. Bijzonder geschikt voor warme en vochtige nachten.",
        beeld: { src: "/products/3d-sense-cotton/sfeer-ventilatieband.webp", breedte: 1262, hoogte: 2000, alt: "Vrouw drukt met haar hand in het 3D Sense kussen; de grijze ventilatieband is van dichtbij te zien", positie: "50% 82%" },
      },
      {
        kop: "100% natuurlijk percale katoen.",
        tekst: "De hoogwaardige tijk is vervaardigd uit 100% percale katoen met een draaddichtheid van 300 TC. De fijne, ademende weving voelt zacht en aangenaam aan op de huid. Natuurlijk slaapcomfort met een luxueuze box-stitching afwerking.",
        beeld: { src: "/products/3d-sense-cotton/sfeer-bed.webp", breedte: 1440, hoogte: 2000, alt: "Vrouw legt het 3D Sense hoofdkussen op een opgemaakt bed", positie: "50% 92%" },
      },
      {
        kop: "Volumineus. Veerkrachtig. Hypoallergeen.",
        tekst: "Het hoofdkussen is royaal gevuld met hoogwaardige gesiliconiseerde holle vezels. De luchtige vezelstructuur combineert zachtheid met veerkracht en biedt een uitgebalanceerde ondersteuning van het hoofd en de nek. De hypoallergene vulling draagt bij aan een aangename slaapomgeving.",
        beeld: { src: "/products/3d-sense-cotton/sfeer-opschudden.webp", breedte: 2000, hoogte: 1031, alt: "Het 3D Sense hoofdkussen wordt opgeschud op bed en veert terug", positie: "42% 50%" },
      },
    ],
    bekijkOok: [DEKBEDSET, VEREN, ORTHIFLEX],
  },
  "hotel-verenkussen": {
    bron: "paper",
    punten: [{ icoon: "flower-2", tekst: "Tijk van 100% percale katoen" }, { icoon: "feather", tekst: "Kern van ganzenveren" }, { icoon: "layers", tekst: "Medium tot stevige ondersteuning" }],
    geschikt: {
      kop: "Voor wie is dit kussen geschikt?",
      inleiding: "Dit kussen is ideaal voor iedereen die:",
      punten: [
        "Zacht wil liggen, met stevige ondersteuning eronder.",
        "Op de rug, zij of buik slaapt.",
        "Een medium tot stevig kussen zoekt van circa 10 cm hoog.",
        "De voorkeur geeft aan ademend percale katoen.",
        "Een kussen wil dat makkelijk te wassen is, op 40 °C.",
      ],
    },
    specificaties: [
      ["Maat", "50 × 70 cm"],
      ["Opbouw", "3 kamers"],
      ["Kern", "Witte ganzenveren"],
      ["Buitenkamers", "Microgelpolyester, 120 g/m² per zijde"],
      ["Tijk", "100% percale katoen, 233 TC"],
      ["Gewicht", "Circa 1.500 gram"],
      ["Hoogte", "Circa 10 cm"],
      ["Stevigheid", "Medium tot stevig"],
      ["Afwerking", "Zilverkleurige bies"],
    ],
    onderhoud: { kop: "Materiaal en onderhoud", alineas: ["Het kussen is wasbaar op 40 °C. Volgens de productinformatie is het geschikt voor rug-, zij- en buikslapers."] },
    verhaal: [
      {
        kop: "Heerlijk zacht. Precies de ondersteuning die je zoekt.",
        tekst: "Dit kussen is opgebouwd uit drie kamers. De buitenste kamers zijn gevuld met zacht microgel, de kern met witte ganzenveren. Zacht aan de buitenkant, stevig waar het telt.",
        beeld: { winkel: "8720105615184-3", alt: "Hotel Verenkussen rechtopstaand met zichtbare doorgestikte vakken", passend: true },
      },
      {
        kop: "Een kern van veren voor stevigheid.",
        tekst: "De verenkern geeft het kussen zijn medium tot stevige ondersteuning. Met een hoogte van circa 10 cm ligt je hoofd comfortabel, of je nu op je rug, zij of buik slaapt.",
        beeld: { winkel: "8720105615184-6", alt: "Zijaanzicht van het Hotel Verenkussen met zilverkleurige bies", passend: true },
      },
      {
        kop: "Ademend percale katoen.",
        tekst: "De tijk is van 100% percale katoen (233 TC) en afgewerkt met een zilverkleurige bies. Het kussen is wasbaar op 40 °C, zodat het lang fris blijft.",
        beeld: { winkel: "8720105615184-5", alt: "Hotel Verenkussen liggend, schuin van boven gezien", passend: true },
      },
    ],
    bekijkOok: [DEKBEDSET, ORTHIFLEX, SENSE],
  },

  // ---- Dekbedden ----
  "deluxe-percale-dekbedset": {
    bron: "paper",
    punten: [{ icoon: "flower-2", tekst: "100% hotel-kwaliteit katoen" }, { icoon: "wind", tekst: "Koel en ademend" }, ANTIALLERGISCH],
    toelichting: "Inclusief kussenslopen",
    specificaties: [
      ["Maten", "200 × 220 cm en 240 × 220 cm"],
      ["Kleuren", "Beige en Taupe Bruin"],
      ["In de doos", "1 gevuld dekbed en 2 bijpassende kussenslopen"],
      ["Buitenkant", "Tijk van 100% katoen (percale), 233 TC"],
      ["Vulling", "100% luchtige gesiliconiseerde vezel"],
    ],
    onderhoud: {
      kop: "Materiaal en onderhoud",
      alineas: ["De buitenkant van het dekbed is van katoen in een percale weving (233 TC): glad, zacht en ademend. De vulling is van 100% luchtige gesiliconiseerde vezel. Volg voor het wassen altijd het wasvoorschrift op het label van het product."],
    },
    verhaal: [
      {
        kop: "Natuurlijk ademend. 100% percale katoen.",
        tekst: "De buitenkant is gemaakt van 100% katoen, luchtig geweven in percale met een draaddichtheid van 233 TC. Een hoogwaardige, fijne stof die zacht, glad en fris aanvoelt op de huid.",
        beeld: { winkel: { Beige: "8720578174560-3", "Taupe Bruin": "8720578234561-3" }, alt: "Detail van de zachte katoenen buitenkant en de afgewerkte rand" },
      },
      {
        kop: "Comfortabel tijdens warme nachten.",
        tekst: "De ademende katoenen buitenkant in combinatie met een luchtige, holle vezelvulling zorgt voor optimale luchtcirculatie. Zo slaap je aangenaam, ook tijdens warme nachten.",
        beeld: { winkel: { Beige: "8720578174560-4", "Taupe Bruin": "8720578234561-4" }, alt: "Close-up van de doorgestikte vakken en kussenslopen" },
      },
      {
        kop: "Een complete, stijlvolle dekbedset.",
        tekst: "Geen apart dekbedovertrek nodig. Het dekbed wordt geleverd met twee bijpassende kussenslopen. Verkrijgbaar in Beige en Taupe Bruin, voor een stijlvol en compleet opgemaakt bed.",
        beeld: { winkel: { Beige: "8720578174591-1", "Taupe Bruin": "8720578234592" }, alt: "Bijpassende kussenslopen" },
      },
    ],
    bekijkOok: [VEREN, ORTHIFLEX, SENSE],
  },
  "cryotex-cooling-dekbed": {
    bron: "paper",
    punten: [{ icoon: "snowflake", tekst: "Koel aan beide kanten door CryoTex©" }, { icoon: "wind", tekst: "Licht en dun" }, { icoon: "heart", tekst: "Geen overtrek nodig" }],
    kenmerken: {
      titel: "Waarom dit dekbed zo geliefd is in Suriname",
      blokken: [
        { kop: "Verkoelend & zijdezacht", tekst: "De buitenlaag is gemaakt van CryoTex© technologie. Dit zorgt voor een aangenaam verkoelende touch en voelt tegelijkertijd zijdezacht aan op de huid.", beeld: null },
        { kop: "Luchtig & hypoallergeen", tekst: "Het dekbed is gevuld met een lichte silk mixvulling die optimaal ademt en warmte reguleert. Dit helpt nachtelijk zweten te verminderen en is antiallergisch.", beeld: null },
        { kop: "Chique afwerking", tekst: "Functioneel én stijlvol afgewerkt met een luxe golfweving, doorgestikt patroon en elegante piping. Dit dekbed geeft elke slaapkamer een verfijnde uitstraling.", beeld: null },
      ],
    },
    film: {
      titel: "Het verkoelende dekbed uitgelegd in één minuut",
      tekst: "Waarom het Cooling Dekbed van Dutch Caribbean Bedding wordt gezien als het beste dekbed van Suriname? Dat laten we je zien in slechts één minuut.",
      src: null,
    },
    cijfers: {
      titel: "Bewezen voordelen uit de praktijk",
      rijen: [
        { procent: 94, tekst: "Ervaren een duidelijke verbetering van hun slaapkwaliteit" },
        { procent: 88, tekst: "Voelden zich comfortabeler tijdens de nacht door een stabielere temperatuur" },
        { procent: 96, tekst: "Gaven aan het verkoelende comfort te verkiezen boven hun oude laken" },
      ],
      bron: "Gebaseerd op intern klantonderzoek over een periode van 3 weken.",
    },
    vergelijking: {
      titel: "Wat zijn de verschillen met een traditioneel dekbed?",
      inleiding: "Hoe verschilt het CryoTex© Cooling Dekbed van de dunne, verouderde polyester dekens waar veel mensen in Suriname nog onder slapen? Laten we ze eens vergelijken:",
      zij: {
        kop: "Achterhaalde polyester dekbedden",
        punten: ["Wordt snel warm bij contact met het lichaam", "Laat nauwelijks lucht door", "Voelt plakkerig aan op de huid", "Huidirritatie door chemische bewerking", "Gemaakt zonder aandacht voor het milieu"],
      },
      wij: {
        kop: "Cooling Dekbed",
        punten: [
          "Voelt direct koel en licht aan bij aanraking",
          "Laat lucht vrij circuleren door het dekbed",
          "Blijft droog en comfortabel tijdens de nacht",
          "Gemaakt van huidvriendelijke en hypoallergene materialen",
          "Duurzaam geproduceerd met respect voor het milieu en OEKO TEX 100 gecertificeerd",
        ],
      },
    },
  },
  "bamboe-touch-dekbed": {
    bron: "eigen",
    punten: [{ icoon: "cloud", tekst: "Zachte buitenkant" }, { icoon: "wind", tekst: "Luchtige vulling van holle vezels" }, { icoon: "heart", tekst: "Fijn in een kamer met airco" }],
  },
  "hoteldekbed-percale": {
    bron: "eigen",
    punten: [{ icoon: "flower-2", tekst: "Tijk van 100% percale katoen" }, { icoon: "cloud", tekst: "Volle vulling van holle vezels" }, { icoon: "heart", tekst: "Fijn in een kamer met airco" }],
  },

  // ---- Lakenset ----
  "bamboekatoen-lakenset": {
    bron: "paper",
    punten: [{ icoon: "flower-2", tekst: "Zachte mix van bamboe en katoen" }, { icoon: "package-check", tekst: "Complete set met twee slopen" }, { icoon: "ruler-dimension-line", tekst: `Past om matrassen tot ${LAKENSET_MATRASHOOGTE} cm` }],
    kenmerken: {
      titel: "Wat deze Bamboekatoen lakenset zo uniek maakt in Suriname",
      blokken: [
        { kop: "Bamboe & katoenmix", tekst: "Gemaakt van 60% bamboe viscose en 40% organisch katoen. De stof ademt, reguleert vocht en is van nature antiallergisch. Deze set blijft mooi was na was.", beeld: null },
        { kop: "Zijdezacht en verkoelend", tekst: "Door de satijnweving voelen de lakens zijdezacht aan en hebben ze een chique uitstraling. Heerlijk licht en koel om comfortabel onder te slapen.", beeld: null },
        { kop: "Blijft perfect op zijn plek", tekst: "Het hoeslaken heeft extra stevige elastische banden in de hoeken, zodat het strak om het matras blijft zitten en niet verschuift tijdens het slapen.", beeld: null },
        { kop: `Past tot ${LAKENSET_MATRASHOOGTE} cm hoog`, tekst: `Dankzij extra dwarselastiek past het hoeslaken moeiteloos om matrassen tot ${LAKENSET_MATRASHOOGTE} cm hoog, zelfs met een dikke topper.`, beeld: null },
      ],
    },
    film: {
      titel: "De Bamboekatoen lakenset uitgelegd in één minuut",
      tekst: "Waarom de Bamboekatoen lakenset van Dutch Caribbean Bedding wordt gezien als de beste lakenset van Suriname? Dat laten we je zien in slechts één minuut.",
      src: null,
    },
    vergelijking: {
      titel: "Wat zijn de verschillen met een traditionele lakenset?",
      inleiding: "Een laken ligt de hele nacht tegen je huid, dus de stof maakt veel uit. Vergelijk onze lakenset met de dunne polyester lakens waarmee velen van ons zijn opgegroeid:",
      zij: {
        kop: "Dunne polyester lakens",
        punten: [
          "Voelt snel warm, zweterig en benauwd aan",
          "Volledig synthetisch en chemisch behandeld, kan de huid irriteren",
          "Houdt stof, bacteriën en allergenen vast",
          "Slijt snel, verliest vorm en oogt goedkoop",
          "Gemaakt zonder aandacht voor mens en milieu",
        ],
      },
      wij: {
        kop: "Bamboekatoen lakenset",
        punten: [
          "Luchtig en ademend, zodat warmte en zweet worden afgevoerd",
          "Gemaakt van natuurlijke bamboe viscose en organisch katoen",
          "Van nature antiallergisch en huidvriendelijk",
          "Geeft je slaapkamer een luxe uitstraling en ondersteunt een gezonde slaapomgeving",
          "Duurzaam geproduceerd met respect voor het milieu en OEKO TEX 100 gecertificeerd",
        ],
      },
    },
    bekijkOok: [COOLING, VEREN, ORTHIFLEX],
  },

  // ---- Hoeslakens ----
  "jersey-hoeslaken": {
    bron: "paper",
    punten: [{ icoon: "flower-2", tekst: "Zacht gebreid katoen" }, { icoon: "expand", tekst: "Rekt mee en blijft strak" }, { icoon: "heart", tekst: "Strijken niet nodig" }],
    specificaties: [["Materiaal", "100% katoen, jersey"], ["Gewicht", "135 gram per m²"], ["Elastiek", "Rondom"], ["Matrashoogte", "Tot 30 cm"]],
    verhaal: [
      {
        kop: "Zacht jersey van katoen",
        tekst: "Jersey is gebreid katoen. Het voelt zacht en soepel en rekt licht mee met je matras.",
        beeld: { winkel: "8717703801156_6_1600px", alt: "Jersey hoeslaken van dichtbij" },
      },
      {
        kop: "Past om matrassen tot 30 cm hoog",
        tekst: "Het hoeslaken is er in meerdere maten. Twijfel je welke je nodig hebt? De maathulp helpt je kiezen.",
        beeld: { winkel: "8717703801156_4_1600px", alt: "Jersey hoeslaken om een matras" },
      },
      {
        kop: "Kies de kleur die bij je bed past",
        tekst: "Effen kleuren die je makkelijk combineert met je lakenset, dekbedovertrek en kussenslopen.",
        beeld: { winkel: "8717703801156_1600px", alt: "Bed opgemaakt met een jersey hoeslaken" },
      },
    ],
    bekijkOok: ["kussensloop-katoen-wit", DESERT, "dekbedovertrek-katoen-washed-wit", MEMORY],
  },
  "double-jersey-hoeslaken": {
    bron: "eigen",
    punten: [{ icoon: "layers", tekst: "Dubbel gebreid, extra dik" }, { icoon: "expand", tekst: "Rekt mee en blijft strak" }, { icoon: "heart", tekst: "Strijken niet nodig" }],
  },
  "percale-hoeslaken": { bron: "eigen", punten: [PERCALE, { icoon: "wind", tekst: "Voelt koel en fris aan" }, TOT_30] },
  "satijn-hoeslaken": { bron: "eigen", punten: [KATOENSATIJN, GLANS, TOT_30] },
  "waterdicht-hoeslaken": {
    bron: "eigen",
    punten: [{ icoon: "droplets", tekst: "Houdt vocht tegen" }, { icoon: "cloud", tekst: "Bovenkant van zachte jersey" }, { icoon: "expand", tekst: "Elastiek rondom" }],
  },

  // ---- Dekbedovertrekken ----
  "washed-katoen-dekbedovertrek": { bron: "eigen", punten: GEWASSEN },
  "stone-washed-taupe-dekbedovertrek": { bron: "eigen", punten: GEWASSEN },
  "hotel-brata-dekbedovertrek": { bron: "eigen", punten: [PERCALE, { icoon: "wind", tekst: "Glad en fris, zoals in een hotel" }, TWEE_SLOPEN] },
  "isabella-dekbedovertrek": { bron: "eigen", punten: SATIJNPRINT },
  "edvard-dekbedovertrek": { bron: "eigen", punten: SATIJNPRINT },
  "uni-satin-dekbedovertrek": { bron: "eigen", punten: SATIJNPRINT },
  "berlin-dekbedovertrek": { bron: "eigen", punten: [{ icoon: "cloud", tekst: "Zachte microvezel" }, { icoon: "wind", tekst: "Licht en snel droog" }, TWEE_SLOPEN] },
  "bianco-dekbedovertrek": { bron: "eigen", punten: DESSIN },
  "breccia-dekbedovertrek": { bron: "eigen", punten: DESSIN },
  "nero-dekbedovertrek": { bron: "eigen", punten: DESSIN },
  "durk-dekbedovertrek": { bron: "eigen", punten: [{ icoon: "flower-2", tekst: "100% katoen" }, { icoon: "layers", tekst: "Twee kanten, elk een eigen design" }, TWEE_SLOPEN] },

  // ---- Kussenslopen ----
  "katoen-kussenslopen": { bron: "eigen", punten: [{ icoon: "flower-2", tekst: "100% katoen" }, { icoon: "package-check", tekst: "Twee slopen van 60 × 70 cm" }, { icoon: "heart", tekst: "Past overal bij" }] },
  "katoensatijn-kussenslopen": { bron: "eigen", punten: [KATOENSATIJN, { icoon: "package-check", tekst: "Twee slopen van 60 × 70 cm" }, GLANS] },

  // ---- Sierkussen en gift voucher ----
  sierkussen: {
    bron: "paper",
    punten: [{ icoon: "crown", tekst: "Luxe toevoeging aan je slaapkamer" }, { icoon: "layers", tekst: "Afneembare, hoogwaardige hoes" }, { icoon: "wind", tekst: "Met holle vezel of Donszacht" }],
    toelichting: "Donszacht is een synthetische vulling die voelt als dons, zonder veren.",
    specificaties: [["Merk", "Dutch Caribbean Bedding"], ["Maat", "45 × 45 cm"], ["Vulling", "Holle vezel of Donszacht (synthetisch)"], ["Hoes", "Geweven polyester, afneembaar"]],
    bekijkOok: ["sierkussen-groen", "sierkussen-olijf", MEMORY, DESERT],
  },
  "gift-voucher": {
    bron: "paper",
    punten: [{ icoon: "gift", tekst: "Echte kaart om te geven" }, { icoon: "banknote", tekst: "Kies $50, $100 of $150" }, { icoon: "calendar-check", tekst: "Geldig tot 1 januari 2028" }],
    specificaties: [["Soort", "Fysieke cadeaukaart"], ["Waarde", "$50, $100 of $150"], ["Ophalen", SITE.address.line1]],
    bekijkOok: [],
  },
};

/**
 * Zoekt de foto bij een blok op, eerst bij de gekozen kleur en anders bij de andere kleuren van hetzelfde product.
 * null: er is geen beeld gekozen, of de winkel heeft die foto niet meer. Toon dan het blok zonder foto.
 */
export function blokfoto(beeld: Blokbeeld | null, product: Pick<WinkelProduct, "fotos" | "kleuren">, kleur = ""): Foto | null {
  if (!beeld) return null;
  if ("src" in beeld) return { src: beeld.src, breedte: beeld.breedte, hoogte: beeld.hoogte, alt: beeld.alt };
  const naam = typeof beeld.winkel === "string" ? beeld.winkel : beeld.winkel[kleur];
  const gekozen = product.kleuren.find((k) => k.naam === kleur)?.fotos ?? [];
  const foto = [...gekozen, ...product.fotos, ...product.kleuren.flatMap((k) => k.fotos)].find((f) => bestandsnaam(f.src) === naam);
  return foto ? { ...foto, alt: beeld.alt } : null;
}

// ---- Hoofdkussens vergelijken (categoriepagina, Paper) ----

export interface Score {
  naam: "Stevigheid" | "Hoogte" | "Verkoeling" | "Ventilatie";
  /** Gevulde vakjes van de tien. */
  vast: number;
  /** Lichtere vakjes erna: zo ver kun je het zelf aanpassen. */
  instelbaar: number;
  /** Vakje waarna het lichte stuk begint; bij `vast` 0 staat het lichte stuk los in de balk. */
  vanaf: number;
  label: string;
}
const score = (naam: Score["naam"], vast: number, label: string, instelbaar = 0, vanaf = vast): Score => ({ naam, vast, instelbaar, vanaf, label });

/** `kort`: de regel op de kaart op de homepage en in het megamenu. */
export const KUSSENKAARTEN: Record<string, { kort: string; punten: [string, string]; scores: Score[] }> = {
  "cryotex-orthiflex-kussen": {
    kort: "Drie lagen die je zelf aanpast",
    punten: ["Drie losse lagen, zelf aan te passen", "Verkoelende hoes met CryoTex©"],
    scores: [score("Stevigheid", 8, "Heel stevig", 1), score("Hoogte", 2, "Zelf aan te passen", 2), score("Verkoeling", 9, "Erg koel"), score("Ventilatie", 5, "Gemiddeld")],
  },
  "cryotex-memory-foam-kussen": {
    kort: "Past zich aan je houding aan",
    punten: ["Vulling weg te halen tot het goed voelt", "Verkoelende hoes met CryoTex©"],
    scores: [score("Stevigheid", 0, "Zelf aan te passen", 6, 2), score("Hoogte", 0, "Zelf aan te passen", 6, 2), score("Verkoeling", 9, "Erg koel"), score("Ventilatie", 6, "Luchtig")],
  },
  "3d-sense-kussen": {
    kort: "Katoen met ventilatieband",
    punten: ["Tijk van 100% percale katoen", "Ventilatieband voor luchtcirculatie"],
    scores: [score("Stevigheid", 6, "Medium"), score("Hoogte", 5, "Halfhoog"), score("Verkoeling", 7, "Koel"), score("Ventilatie", 9, "Erg luchtig")],
  },
  "hotel-verenkussen": {
    kort: "Zachte buitenkant, stevige kern",
    punten: ["Stevige kern van ganzenveren", "Tijk van 100% percale katoen"],
    scores: [score("Stevigheid", 7, "Stevig"), score("Hoogte", 6, "Halfhoog"), score("Verkoeling", 3, "Neutraal"), score("Ventilatie", 4, "Gemiddeld")],
  },
};

/** Keuzehulp op de categoriepagina Lakensets (Paper). */
export const LAKENSET_KEUZEHULP = {
  titel: "Welke lakenset past bij jou?",
  stappen: [
    { kop: "Eerst de maat", tekst: `Meet de breedte van je matras. De set is er voor een matras van 160, 180 of 200 cm breed. Het hoeslaken past op matrassen tot ${LAKENSET_MATRASHOOGTE} cm hoog.` },
    { kop: "Wat erin zit", tekst: "Elke set heeft een hoeslaken, een bovenlaken en twee kussenslopen van 50 × 70 cm. Hoe breder je matras, hoe breder het bovenlaken." },
    { kop: "Dan de kleur", tekst: "Kies uit Desert Brown, Ocean Teal en Cloud White. Alle drie zijn van 60% bamboe viscose en 40% organisch katoen." },
  ],
};
