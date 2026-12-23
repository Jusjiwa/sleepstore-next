// Koopgids onderaan een categoriepagina: korte uitleg in gewone taal die helpt kiezen (en die zoekmachines lezen).
// Concepttekst van 23 december 2026, nog na te lezen door de eigenaar. Alleen wat we zeker weten: geen medische of
// onbewezen claims. Tekst is zichtbaar op de site: geen liggend streepje gebruiken.
import type { CategorySlug } from "./structure";

export interface Guide {
  title: string;
  sections: { title: string; text: string }[];
}

export const CATEGORY_GUIDE: Partial<Record<CategorySlug, Guide>> = {
  hoeslakens: {
    title: "Welk hoeslaken past bij jou?",
    sections: [
      { title: "Eerst de maat", text: "Meet de breedte en de lengte van je matras. Een hoeslaken van 160 × 200 cm is voor een matras van 160 cm breed en 200 cm lang. Twijfel je tussen twee maten, stuur ons een bericht via WhatsApp." },
      { title: "Jersey, percale of satijn", text: "Jersey is gebreid katoen dat een beetje rekt: het zit altijd strak en je hoeft het niet te strijken. Percale is glad geweven katoen dat koel en fris aanvoelt. Katoensatijn heeft een zachte glans en voelt soepel aan." },
      { title: "Een waterdicht hoeslaken", text: "Wil je je matras beschermen tegen vocht, kies dan een waterdicht hoeslaken. Je legt het onder je gewone hoeslaken of gebruikt het los." },
    ],
  },
  dekbedden: {
    title: "Een dekbed kiezen voor warme nachten",
    sections: [
      { title: "Licht en ademend", text: "In Suriname slaap je het prettigst onder een licht dekbed dat lucht doorlaat. Slaap je met airco, dan mag het dekbed iets voller zijn." },
      { title: "De juiste maat", text: "Voor een matras tot 160 cm breed past meestal een dekbed van 200 × 220 cm. Voor een matras vanaf 180 cm kies je 240 × 220 cm, zodat het dekbed aan beide kanten ruim overhangt." },
      { title: "Los dekbed of complete set", text: "Een dekbedset wordt geleverd met bijpassende kussenslopen. Bij een los dekbed kies je zelf een dekbedovertrek erbij." },
    ],
  },
  dekbedovertrekken: {
    title: "Het juiste dekbedovertrek kiezen",
    sections: [
      { title: "Zelfde maat als je dekbed", text: "Kies het overtrek in dezelfde maat als je dekbed: 200 × 220 cm bij een dekbed van 200 × 220 cm. Bij elk overtrek zitten bijpassende kussenslopen." },
      { title: "Welke stof", text: "Percale katoen voelt glad en koel aan. Katoensatijn is soepel met een zachte glans. Washed katoen heeft een losse, gekreukte look en hoef je niet te strijken." },
    ],
  },
  hoofdkussens: {
    title: "Welk hoofdkussen past bij jou?",
    sections: [
      { title: "Kijk naar je slaaphouding", text: "Slaap je op je zij, dan heb je meestal een hoger en steviger kussen nodig dan wanneer je op je rug of buik slaapt. Bij een kussen met losse vulling pas je de hoogte zelf aan." },
      { title: "Veren, memory foam of katoen", text: "Een verenkussen voelt zacht en veerkrachtig. Memory foam vormt zich naar je hoofd en nek. Een kussen met een katoenen tijk voelt fris en ademend aan." },
      { title: "Liever eerst voelen", text: "In onze winkel in Hermitage Mall liggen de kussens klaar om uit te proberen. We helpen je graag kiezen." },
    ],
  },
  lakensets: {
    title: "Wat zit er in een lakenset?",
    sections: [
      { title: "Alles in één keer", text: "In een lakenset zitten een hoeslaken, een bovenlaken en twee kussenslopen in dezelfde kleur en stof. Zo is je bed in één keer compleet." },
      { title: "De maat kiezen", text: "De maat van de set is de maat van het hoeslaken, dus de maat van je matras. Het bovenlaken is ruim genoeg om aan de zijkanten in te stoppen." },
    ],
  },
  kussenslopen: {
    title: "Kussenslopen kiezen",
    sections: [
      { title: "Maat", text: "Onze kussenslopen passen om een hoofdkussen van 50 × 70 cm, de meest gebruikte maat. Je koopt ze per twee." },
      { title: "Katoen of katoensatijn", text: "Katoen voelt fris en stevig aan. Katoensatijn is gladder en heeft een zachte glans." },
    ],
  },
};
