// Teksten van /veelgestelde-vragen, letterlijk uit Paper ("Alle vragen", pagina 6). Voorlopige plek: dezelfde vorm staat straks in
// src/content/vragen.ts. Wisselen is daarna een regel in app/veelgestelde-vragen/page.tsx; dit bestand kan dan weg.
import type { VraagAntwoord } from "./types";

const LEVERING_BEDRIJVEN: VraagAntwoord = { vraag: "Leveren jullie ook aan bedrijven?", antwoord: "Ja. Heb je beddengoed nodig voor een hotel, guesthouse of ander bedrijf, neem dan contact met ons op." };
const WELKE_MAAT: VraagAntwoord = {
  vraag: "Welke maat heb ik nodig?",
  antwoord: "Voor een hoeslaken of lakenset kijk je naar de maat van je matras. Voor een dekbedovertrek kijk je naar de maat van je dekbed. Twijfel je, stuur ons dan je maten, dan helpen we je kiezen.",
};

export interface Vragengroep {
  /** Anker in het adres; de footer linkt ernaar. */
  id: string;
  kop: string;
  vragen: VraagAntwoord[];
}

export const VRAGENPAGINA_KOP = { titel: "Veelgestelde vragen", tekst: "Heb je een vraag? We helpen je graag verder." };

/** De pagina /veelgestelde-vragen, in de volgorde van Paper. */
export const vragenpagina = (): Vragengroep[] => [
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
      { vraag: "Wat kost bezorgen?", antwoord: "Bezorgen op zaterdag in Paramaribo kost SRD 390 ($10). Je ziet de bezorgkosten ook bij het afrekenen, voordat je bestelt. Ophalen is altijd gratis." },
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
