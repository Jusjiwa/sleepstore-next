// Algemene voorwaarden, letterlijk uit Paper (pagina 8, NU GELDIG).
import { bekendBezorgbedrag, type Bezorgen } from "./vragen";

export interface Artikel {
  kop: string;
  alineas: string[];
  /** Dit woord in de tekst is een link. */
  link?: { woord: string; href: string };
}

export const VOORWAARDEN_KOP = "Algemene voorwaarden";

/**
 * Regel onderaan: "Laatst bijgewerkt: …". In Paper staat "[datum van plaatsen]". null tot de eigenaar de pagina plaatst; de
 * pagina laat de regel dan weg. Vul hem in als "12 januari 2027".
 */
export const VOORWAARDEN_BIJGEWERKT: string | null = null;

const kosten = (bedrag: string | null) => (bedrag ? `Bezorgen kost ${bedrag}. Je ziet de bezorgkosten ook bij het afrekenen, voordat je bestelt.` : "Je ziet de bezorgkosten bij het afrekenen, voordat je bestelt.");

/** Geef `await bezorgen()` mee voor het bedrag uit de winkel. Zonder bedrag verwijst artikel 5 naar het afrekenen. */
export const voorwaarden = (b?: Bezorgen): Artikel[] => [
  { kop: "Voor wie gelden deze voorwaarden?", alineas: ["Deze voorwaarden gelden voor alle aankopen bij SleepStore N.V., online en in de winkel. Onze winkel is in Hermitage Mall, Unit 54, boven de DA, in Paramaribo, Suriname."] },
  { kop: "Bestellen", alineas: ["Je bestelt via onze website of je koopt direct in de winkel. Na een online bestelling krijg je de betaalgegevens. Controleer of je product, maat, aantal en contactgegevens kloppen, en laat het ons snel weten als er iets niet goed is."] },
  {
    kop: "Betalen",
    alineas: [
      "Een online bestelling betaal je per bankoverschrijving naar onze rekening bij DSB, in SRD, USD of EUR. Zet je bestelnummer bij de overschrijving.",
      "Je bestelling is definitief zodra we je betaling hebben ontvangen. Tot die tijd zijn de artikelen niet voor je achtergehouden. Is een artikel intussen toch uitverkocht, dan nemen we contact met je op om samen een oplossing te zoeken.",
    ],
  },
  { kop: "Ophalen", alineas: ["Ophalen is gratis en kan in onze winkel in Hermitage Mall, van maandag tot en met zaterdag, van 09:00 tot 21:00. Neem je bestelnummer mee."] },
  {
    kop: "Bezorgen",
    alineas: [`We bezorgen op zaterdag en alleen binnen Paramaribo. ${kosten(bekendBezorgbedrag(b))} Valt je adres buiten ons bezorggebied, dan nemen we contact met je op.`],
  },
  {
    kop: "Ruilen en terugbrengen",
    alineas: [
      "Je kunt een product binnen 3 dagen na ontvangst terugbrengen. Haal je je bestelling op, dan telt de termijn vanaf de dag van ophalen.",
      "Dit kan alleen als het product ongeopend en ongebruikt is, in de originele, gesloten verpakking. Beddengoed is een persoonlijk product. Daarom nemen we geopende of gebruikte producten niet terug.",
      "Neem eerst contact met ons op en houd je bestelnummer of bon bij de hand. Daarna breng je het product naar onze winkel. Is het product in originele staat, dan krijg je je geld terug. We maken het bedrag altijd digitaal over en betalen niet contant terug.",
      "Ruilen in de winkel kan alleen voor precies hetzelfde product, met dezelfde maat, kleur en prijs. We verrekenen geen bedragen tussen verschillende producten. Wil je iets anders, dan krijg je eerst je geld terug en doe je daarna een nieuwe aankoop.",
      "Producten die je in een aanbieding hebt gekocht, kun je niet terugbrengen of ruilen.",
    ],
  },
  { kop: "Beschadigd of verkeerd product", alineas: ["Controleer je bestelling het liefst meteen bij het ophalen of bezorgen. Is een product beschadigd of klopt er iets niet, laat het ons dan direct weten en stuur een foto via WhatsApp. Dan zoeken we samen een oplossing."] },
  {
    kop: "Je gegevens",
    link: { woord: "privacybeleid", href: "/privacybeleid" },
    alineas: ["We gebruiken je gegevens om je bestelling te verwerken en onze dienstverlening te verbeteren. We gaan er vertrouwelijk mee om. In ons privacybeleid lees je hier meer over."],
  },
  { kop: "Vragen of klachten", alineas: ["Bel 468 000, stuur ons een bericht via WhatsApp of mail naar klantenservice@sleepstore.sr. We zijn bereikbaar van maandag tot en met zaterdag, van 09:00 tot 21:00."] },
  { kop: "Wijzigingen", alineas: ["We kunnen deze voorwaarden aanpassen. De nieuwste versie staat altijd op deze pagina. Voor je bestelling gelden de voorwaarden van het moment waarop je bestelde."] },
];
