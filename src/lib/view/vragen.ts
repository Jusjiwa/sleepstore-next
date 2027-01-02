// Veelgestelde vragen op de homepage. De vragen staan in Paper (homepage). De antwoorden komen woordelijk uit Paper,
// "Vragen per categorie" (goedgekeurd op 1 januari 2027) en "Alle antwoorden".
// Het bedrag voor bezorgen staat als tekst in Paper; het hoort uit de winkel te komen zodra dat kan.
import type { VraagAntwoord } from "./types";

export const HOMEPAGE_VRAGEN: VraagAntwoord[] = [
  {
    vraag: "Hoe bestel en betaal ik?",
    antwoord: "Je bestelt online en betaalt daarna zelf via een bankoverschrijving. Je bestelling is definitief zodra je betaling binnen is. Je kunt ook gewoon langskomen in de winkel.",
  },
  { vraag: "Bezorgen jullie ook?", antwoord: "Ja, op zaterdag in Paramaribo. Dat kost SRD 390 ($10). Ophalen in Hermitage Mall is gratis." },
  // Voor deze twee staat nergens in Paper een antwoord.
  { vraag: "Waarom is jullie beddengoed duurder dan ik gewend ben?", antwoord: null },
  { vraag: "Wat doen jullie anders dan andere winkels?", antwoord: null },
  {
    vraag: "Welk kussen past bij mij?",
    antwoord: "Op je rug of zij kun je met al onze kussens terecht. Slaap je op je buik, kies dan het 3D Sense Pillow, het Memory Foam Pillow of het Hotel Verenkussen.",
  },
  {
    vraag: "Welke maat heb ik nodig?",
    antwoord: "Voor een hoeslaken of lakenset kijk je naar de maat van je matras. Voor een dekbedovertrek kijk je naar de maat van je dekbed. Twijfel je, stuur ons dan je maten, dan helpen we je kiezen.",
  },
  {
    vraag: "Kan ik ruilen of terugbrengen?",
    antwoord:
      "Dat kan binnen 3 dagen na ontvangst, als het product ongeopend en ongebruikt is en in de originele verpakking zit. Je krijgt je geld terug via een overboeking. Ruilen kan alleen voor precies hetzelfde product. Producten uit een aanbieding kun je niet terugbrengen.",
  },
  { vraag: "Leveren jullie ook aan bedrijven?", antwoord: "Ja. Heb je beddengoed nodig voor een hotel, guesthouse of ander bedrijf, neem dan contact met ons op." },
];

/** Live tonen we alleen vragen met een antwoord. In de demo blijft een open vraag staan, duidelijk gemarkeerd. */
export const vragenVoor = (vragen: VraagAntwoord[], demo: boolean) => (demo ? vragen : vragen.filter((v) => v.antwoord));
