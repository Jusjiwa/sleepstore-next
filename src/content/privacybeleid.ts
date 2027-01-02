// Privacybeleid, letterlijk van de huidige sleepstore.sr/privacybeleid (gelezen op 2 januari 2027). Daar staat "Laatst bewerkt: 26 juli
// 2024". Juridische tekst: niets aanvullen of herschrijven zonder de eigenaar. Wat de nieuwe site doet en hier nog niet in staat, staat
// in docs/catalogus.md, bij Teksten.
import type { Artikel } from "./voorwaarden";

export const PRIVACY_KOP = "Privacybeleid";
export const PRIVACY_BIJGEWERKT = "26 juli 2024";

export const PRIVACYBELEID: Artikel[] = [
  {
    kop: "Verzameling van gegevens",
    alineas: [
      "Wij hechten veel waarde aan de bescherming van uw persoonlijke gegevens. Uw gegevens worden vertrouwelijk behandeld en alleen gebruikt voor de verwerking van bestellingen en het verbeteren van onze diensten.",
      "We verzamelen gegevens zoals naam, adres, e-mailadres en telefoonnummer wanneer u een account aanmaakt of een bestelling plaatst. Deze gegevens zijn nodig om uw bestelling te verwerken en u van dienst te kunnen zijn.",
    ],
  },
  {
    // Op de oude site een lijst met drie punten.
    kop: "Gebruik van gegevens",
    alineas: ["Uw gegevens worden gebruikt voor de volgende doeleinden:", "Verwerking en levering van uw bestelling", "Communicatie over uw bestelling en klantenservice", "Verbetering van onze producten en diensten"],
  },
  { kop: "Delen van gegevens", alineas: ["Wij delen uw gegevens niet met derden, tenzij dit nodig is voor de uitvoering van uw bestelling of als wij hier wettelijk toe verplicht zijn."] },
  { kop: "Beveiliging van gegevens", alineas: ["Wij nemen passende maatregelen om uw gegevens te beschermen tegen ongeoorloofde toegang, verlies of diefstal."] },
  {
    kop: "Uw rechten",
    alineas: ["U heeft het recht om uw persoonlijke gegevens in te zien, te corrigeren of te verwijderen. Neem contact met ons op via klantenservice@sleepstore.sr om uw rechten uit te oefenen."],
    link: { woord: "klantenservice@sleepstore.sr", href: "mailto:klantenservice@sleepstore.sr" },
  },
  {
    kop: "Contact",
    alineas: ["Voor vragen over ons privacybeleid kunt u contact opnemen met onze klantenservice via klantenservice@sleepstore.sr."],
    link: { woord: "klantenservice@sleepstore.sr", href: "mailto:klantenservice@sleepstore.sr" },
  },
];
