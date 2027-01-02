// Privacybeleid van de nieuwe site. Tekst goedgekeurd door de eigenaar op 2 januari 2027: niets aanvullen of herschrijven zonder hem.
// De tekst beschrijft wat de site en SleepStore Core doen. Verandert een bewaartermijn, een meting of een bedrijf dat gegevens
// krijgt, leg dan een nieuwe tekst voor.
import { SITE } from "@/config/site";
import type { Artikel } from "./voorwaarden";

export const PRIVACY_KOP = "Privacybeleid";
/** De dag waarop deze tekst op de site komt. */
export const PRIVACY_BIJGEWERKT = "2 januari 2027";

const mail = { woord: SITE.email, href: `mailto:${SITE.email}` };

export const PRIVACYBELEID: Artikel[] = [
  { kop: "Wie zijn wij?", alineas: [`${SITE.legalName} is verantwoordelijk voor de gegevens die je met ons deelt, online en in de winkel. Je vindt ons in ${SITE.adres.zin}, Suriname.`] },
  {
    kop: "Welke gegevens gebruiken we?",
    alineas: [
      "Bestel je online, dan vragen we je voornaam, achternaam, telefoonnummer en mailadres. Laat je bezorgen, dan vragen we ook je adres. Bij je bestelling bewaren we wat je kocht, wat je betaalde, je IP adres en welke browser je gebruikte.",
      "Koop je in de winkel, dan bewaren we je aankoop met de naam en het telefoonnummer die je aan de kassa geeft.",
      "We gebruiken deze gegevens om je bestelling te verwerken, je te helpen bij vragen, onze boekhouding te doen en onze winkel te verbeteren.",
      "Op onze website staan recensies die klanten op Facebook of Google schreven, met hun naam en soms hun foto. Wil je jouw recensie niet op onze site, laat het ons weten. Dan halen we hem weg.",
    ],
  },
  {
    kop: "Mijn account en spaarpunten",
    alineas: [
      "Je logt in met een code die we naar je WhatsApp nummer of mailadres sturen. Zo weten we zeker dat jij het bent. Geef die code aan niemand. Wij vragen er nooit om.",
      "Herkennen we je nummer, dan zetten we je eerdere bestellingen en aankopen in de winkel bij je account. Soms vragen we eerst om extra bewijs, zoals een oud bestelnummer. In je account houden we ook bij hoeveel spaarpunten je hebt en hoe je ze gebruikt.",
    ],
  },
  {
    kop: "Je betaalbewijs",
    alineas: [
      "Stuur je een betaalbewijs, dan gebruiken we het alleen om je betaling te controleren. Op zo'n bewijs kunnen je naam en rekeningnummer staan. Het is niet openbaar te zien.",
      "Laat je iemand anders betalen via de betaallink, dan ziet diegene het bestelnummer en het bedrag, maar niet je naam, adres of telefoonnummer.",
    ],
  },
  {
    kop: "Berichten van ons",
    alineas: [
      "We sturen je via WhatsApp of mail berichten die bij je bestelling horen, zoals een herinnering om te betalen of je factuur.",
      "Aanbiedingen krijg je alleen als je daar zelf ja op hebt gezegd. Via WhatsApp kunnen we je dan ook om een recensie vragen. Wil je dit niet meer, stuur dan STOP terug via WhatsApp of gebruik de afmeldlink in de mail.",
      "Vraag je om een seintje als een product weer op voorraad is, dan gebruiken we je nummer alleen voor dat ene bericht.",
    ],
  },
  {
    kop: "Cookies en metingen",
    alineas: [
      "Onze website bewaart een paar dingen in je browser die nodig zijn om te winkelen, zoals je winkelmand. Log je in, dan blijf je met een cookie 30 dagen ingelogd.",
      "We meten ook hoe de website wordt gebruikt en of onze advertenties werken. Dat doen we met Meta (Facebook en Instagram), Google Analytics en Hotjar. Zij zien bijvoorbeeld welke pagina's en producten je bekijkt en wat je in je winkelmand legt. Hotjar laat ons zien hoe bezoekers klikken en scrollen. Deze metingen staan standaard aan.",
      "Op de betaalpagina's en in Mijn account meten we niet mee. Hotjar staat ook uit bij het afrekenen.",
      "Is je online bestelling betaald, dan geven we dat door aan Meta. We sturen het bestelnummer, de producten, het bedrag, je IP adres, je browser en de cookies van Meta mee. Je mailadres en telefoonnummer zetten we eerst om in een code. Je naam en adres sturen we niet mee.",
      "In de instellingen van je browser kun je cookies verwijderen of blokkeren. Het doorgeven van een betaalde bestelling gaat via onze server en stopt daar niet mee.",
    ],
  },
  {
    kop: "Met wie delen we gegevens?",
    alineas: [
      "We verkopen je gegevens niet. We delen alleen wat nodig is met bedrijven die ons helpen:",
      "Meta voor WhatsApp en advertenties. Google en Hotjar voor metingen. Plunk voor onze mails. Vercel en Cloudways voor onze website en webshop. Claude van Anthropic voor hulp bij het beheer van de winkel. Claude kan je naam zien, maar je telefoonnummer en mailadres zijn deels verborgen en je adres staat er niet bij.",
      "Laat je bezorgen, dan krijgt de bezorger je naam, adres en telefoonnummer. Verder delen we gegevens alleen als de wet dat van ons vraagt.",
      "Deze bedrijven kunnen je gegevens buiten Suriname verwerken.",
    ],
  },
  {
    kop: "Hoe lang bewaren we je gegevens?",
    alineas: [
      "Bestellingen en facturen bewaren we minstens tien jaar, omdat de belastingwet dat vraagt. Je betaalbewijs blijft bij je bestelling bewaard. Je account en spaarpunten bewaren we zolang je een account hebt.",
      "Inlogcodes wissen we na een paar dagen. Je nummer voor een voorraadmelding wissen we ongeveer drie maanden na het bericht. Komt het product niet terug, dan wissen we je nummer na een jaar.",
    ],
  },
  {
    kop: "Hoe beschermen we je gegevens?",
    alineas: ["Onze website gebruikt een beveiligde verbinding. Betaalbewijzen staan niet op een openbare plek. Alleen mensen die je gegevens nodig hebben voor hun werk kunnen erbij."],
  },
  {
    kop: "Wat kun je zelf vragen?",
    link: mail,
    alineas: [
      `Je kunt ons vragen welke gegevens we van je hebben en ze laten aanpassen of verwijderen. Mail naar ${SITE.email} of kom langs in de winkel. We controleren eerst of jij het echt bent.`,
      "Gegevens die we volgens de wet moeten bewaren, kunnen we niet meteen verwijderen.",
    ],
  },
  {
    kop: "Vragen of wijzigingen",
    link: mail,
    alineas: [
      `Heb je een vraag over je gegevens? Bel ${SITE.phone.display}, stuur ons een bericht via WhatsApp of mail naar ${SITE.email}.`,
      "Verandert er iets in hoe we met je gegevens omgaan, dan passen we deze pagina aan. De nieuwste versie staat altijd hier.",
    ],
  },
];
