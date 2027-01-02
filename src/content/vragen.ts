// Veelgestelde vragen. Teksten letterlijk uit het SEO document en Paper (pagina 7). Het bedrag voor bezorgen komt uit de
// winkel: geef `await bezorgen()` uit lib/server/winkelbedragen.ts mee. Zonder bedrag staat er in de demo en op een preview het
// bedrag uit Paper ($10), en in de echte winkel een zin zonder bedrag.
import { vasteBedragen } from "@/config/omgeving";
import type { CategorieSlug } from "@/config/structure";
import { bedragMand, type Rates } from "@/lib/money";
import { CATEGORIETEKSTEN } from "./categorieen";
import { PRODUCTVRAGEN } from "./productvragen";

export interface Vraag {
  vraag: string;
  antwoord: string;
}

/** Bezorgen op zaterdag in Paramaribo volgens Paper. Alleen een terugval: de winkel is de baas over dit bedrag. */
export const BEZORGKOSTEN_USD_CENTS = 1000;
export interface Bezorgen {
  kostenUsdCents?: number;
  koers?: Rates;
}
/** "SRD 390 ($10)" */
export const bezorgbedrag = ({ kostenUsdCents = BEZORGKOSTEN_USD_CENTS, koers }: Bezorgen = {}) => bedragMand(kostenUsdCents, koers);

/** Zoals bezorgbedrag, maar null als het bedrag niet vaststaat. Gebruik deze in teksten. */
export const bekendBezorgbedrag = (b: Bezorgen = {}): string | null => (b.kostenUsdCents !== undefined || vasteBedragen() ? bezorgbedrag(b) : null);

/** Staan bij elke categorie en elk product onder de eigen vragen, behalve bij de gift voucher. */
export function vasteVragen(b?: Bezorgen): Vraag[] {
  const bedrag = bekendBezorgbedrag(b);
  return [
    { vraag: "Hoe bestel en betaal ik?", antwoord: "Je bestelt online en betaalt daarna zelf via een bankoverschrijving. Je bestelling is definitief zodra je betaling binnen is. Je kunt ook gewoon langskomen in de winkel." },
    { vraag: "Bezorgen jullie ook?", antwoord: `Ja, op zaterdag in Paramaribo. ${bedrag ? `Dat kost ${bedrag}.` : "Je ziet de bezorgkosten bij het afrekenen."} Ophalen in Hermitage Mall is gratis.` },
    {
      vraag: "Kan ik ruilen of terugbrengen?",
      antwoord:
        "Dat kan binnen 3 dagen na ontvangst, als het product ongeopend en ongebruikt is en in de originele verpakking zit. Je krijgt je geld terug via een overboeking. Ruilen kan alleen voor precies hetzelfde product. Producten uit een aanbieding kun je niet terugbrengen.",
    },
  ];
}

/** Alle vragen op een productpagina. `product` is WinkelProduct.sleutel. Zonder eigen set alleen de vaste vragen. */
export function vragenBijProduct(product: string, b?: Bezorgen): Vraag[] {
  const eigen = PRODUCTVRAGEN[product] ?? [];
  return product === "gift-voucher" ? eigen : [...eigen, ...vasteVragen(b)];
}

export const vragenBijCategorie = (categorie: CategorieSlug, b?: Bezorgen): Vraag[] => [...(CATEGORIETEKSTEN[categorie]?.vragen ?? []), ...vasteVragen(b)];

const LEVERING_BEDRIJVEN: Vraag = { vraag: "Leveren jullie ook aan bedrijven?", antwoord: "Ja. Heb je beddengoed nodig voor een hotel, guesthouse of ander bedrijf, neem dan contact met ons op." };
const WELKE_MAAT: Vraag = {
  vraag: "Welke maat heb ik nodig?",
  antwoord: "Voor een hoeslaken of lakenset kijk je naar de maat van je matras. Voor een dekbedovertrek kijk je naar de maat van je dekbed. Twijfel je, stuur ons dan je maten, dan helpen we je kiezen.",
};

/**
 * Vragen op de homepage in de volgorde van Paper. antwoord null: daar staat in Paper en het SEO document nog geen tekst voor.
 * Live weglaten, in de demo gemarkeerd tonen.
 */
export function homepageVragen(b?: Bezorgen): { vraag: string; antwoord: string | null }[] {
  const [bestellen, bezorgen, ruilen] = vasteVragen(b);
  return [
    bestellen,
    bezorgen,
    { vraag: "Waarom is jullie beddengoed duurder dan ik gewend ben?", antwoord: null },
    { vraag: "Wat doen jullie anders dan andere winkels?", antwoord: null },
    {
      vraag: "Welk kussen past bij mij?",
      antwoord: "Op je rug of zij kun je met al onze kussens terecht. Slaap je op je buik, kies dan het 3D Sense Pillow, het Memory Foam Pillow of het Hotel Verenkussen.",
    },
    WELKE_MAAT,
    ruilen,
    LEVERING_BEDRIJVEN,
  ];
}

/** Live alleen vragen met een antwoord. In de demo blijft een open vraag staan, duidelijk gemarkeerd. */
export const vragenVoor = <T extends { antwoord: string | null }>(vragen: T[], demo: boolean): T[] => (demo ? vragen : vragen.filter((v) => v.antwoord));

export interface Vragengroep {
  /** Anker in het adres; de footer linkt ernaar. */
  id: string;
  kop: string;
  vragen: Vraag[];
}

const kosten = (b?: Bezorgen) => {
  const bedrag = bekendBezorgbedrag(b);
  return bedrag ? `Bezorgen op zaterdag in Paramaribo kost ${bedrag}. Je ziet de bezorgkosten ook bij het afrekenen, voordat je bestelt.` : "Je ziet de bezorgkosten bij het afrekenen, voordat je bestelt.";
};

export const VRAGENPAGINA_KOP = { titel: "Veelgestelde vragen", tekst: "Heb je een vraag? We helpen je graag verder." };

/** De pagina /veelgestelde-vragen. */
export const vragenpagina = (b?: Bezorgen): Vragengroep[] => [
  {
    id: "bestellen-en-betalen",
    kop: "Bestellen en betalen",
    vragen: [
      { vraag: "Hoe bestel ik?", antwoord: "Kies je product en maat, leg het in je winkelmand en ga naar afrekenen. Daar kies je of je de bestelling ophaalt of op zaterdag laat bezorgen in Paramaribo. Je kunt ook gewoon langskomen in de winkel." },
      { vraag: "Hoe betaal ik een online bestelling?", antwoord: "Je betaalt per bankoverschrijving naar onze rekening bij DSB, in SRD, USD of EUR. Na het bestellen krijg je de betaalgegevens. Zet je bestelnummer bij de overschrijving, dan kunnen we je betaling snel terugvinden." },
      { vraag: "Wanneer is mijn bestelling definitief?", antwoord: "Zodra we je betaling hebben ontvangen. Tot die tijd zijn de artikelen nog niet voor je achtergehouden." },
      { vraag: "Moet ik online bestellen?", antwoord: "Nee. Je bent altijd welkom in onze winkel in Hermitage Mall. Wil je zeker weten dat een product voor je wordt achtergehouden, bestel en betaal dan online." },
      { vraag: "Kan ik mijn bestelling wijzigen of annuleren?", antwoord: "Neem zo snel mogelijk contact met ons op via 468 000 of WhatsApp en houd je bestelnummer bij de hand. Dan kijken we samen wat er mogelijk is." },
      LEVERING_BEDRIJVEN,
    ],
  },
  {
    id: "ophalen-en-bezorgen",
    kop: "Ophalen en bezorgen",
    vragen: [
      { vraag: "Waar kan ik mijn bestelling ophalen?", antwoord: "In onze winkel: Hermitage Mall, Unit 54, boven de DA, in Paramaribo. Ophalen is gratis en kan van maandag tot en met zaterdag, van 09:00 tot 21:00." },
      { vraag: "Bezorgen jullie ook?", antwoord: "Ja, op zaterdag en alleen binnen Paramaribo. Kies bij het afrekenen voor bezorging en vul je adres in. Woon je buiten Paramaribo, dan kun je je bestelling ophalen in de winkel." },
      { vraag: "Wat kost bezorgen?", antwoord: `${kosten(b)} Ophalen is altijd gratis.` },
    ],
  },
  {
    id: "ruilen-en-terugbrengen",
    kop: "Ruilen en terugbrengen",
    vragen: [
      { vraag: "Kan ik een product terugbrengen?", antwoord: "Ja, binnen 3 dagen na ontvangst, zolang het product ongeopend en ongebruikt is en in de originele verpakking zit. Beddengoed is een persoonlijk product. Daarom nemen we geopende of gebruikte producten niet terug." },
      { vraag: "Krijg ik mijn geld terug?", antwoord: "Ja. Is het product in originele staat, dan maken we het bedrag naar je over. We betalen niet contant terug." },
      { vraag: "Kan ik ruilen voor een ander product?", antwoord: "In de winkel ruilen we alleen voor precies hetzelfde product, met dezelfde maat, kleur en prijs. Wil je iets anders, dan krijg je eerst je geld terug en doe je daarna een nieuwe aankoop. We verrekenen geen bedragen tussen producten." },
      { vraag: "Kan ik een product uit een aanbieding terugbrengen?", antwoord: "Nee. Producten die je in een aanbieding hebt gekocht, kun je niet terugbrengen of ruilen." },
      { vraag: "Hoe breng ik iets terug?", antwoord: "Neem eerst contact met ons op en houd je bestelnummer of bon bij de hand. Daarna breng je het product in de gesloten verpakking naar onze winkel in Hermitage Mall." },
      { vraag: "Er is iets mis met mijn product. Wat nu?", antwoord: "Controleer je bestelling het liefst meteen bij het ophalen of bezorgen. Zie je een beschadiging of klopt er iets niet, laat het ons dan direct weten en stuur een foto via WhatsApp. Dan zoeken we samen een oplossing." },
    ],
  },
  {
    id: "maat-en-advies",
    kop: "Maat en advies",
    vragen: [WELKE_MAAT, { vraag: "Kan ik producten eerst bekijken?", antwoord: "Ja, kom gerust langs in Hermitage Mall. Daar kun je de producten bekijken en krijg je persoonlijk advies." }],
  },
  {
    id: "contact",
    kop: "Contact",
    vragen: [
      {
        vraag: "Hoe kan ik jullie bereiken?",
        antwoord: "Bel 468 000, stuur ons een bericht via WhatsApp of mail naar klantenservice@sleepstore.sr. Je vindt ons in Hermitage Mall, Unit 54, boven de DA, in Paramaribo. We zijn open van maandag tot en met zaterdag, van 09:00 tot 21:00.",
      },
    ],
  },
];
