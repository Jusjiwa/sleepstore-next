// Contactgegevens en de blokken met hulp en de winkel, letterlijk uit Paper (pagina's 3, 6 en 7). Iconen zijn Lucide namen.
import { SITE } from "@/config/site";

/** Zoals Paper het schrijft. SITE.phone.display heeft nog een streepje. */
export const TELEFOON = "468 000";

export const CONTACT_KOP = { titel: "Contact", tekst: "Heb je een vraag? We helpen je graag verder." };

export interface Contactrij {
  icoon: "phone" | "message-circle" | "mail" | "map-pin" | "clock";
  naam: string;
  waarde: string;
  href: string | null;
}

export const CONTACTRIJEN: Contactrij[] = [
  { icoon: "phone", naam: "Bellen", waarde: TELEFOON, href: `tel:${SITE.phone.tel}` },
  { icoon: "message-circle", naam: "WhatsApp", waarde: "WhatsApp ons", href: SITE.whatsapp.url },
  { icoon: "mail", naam: "E-mail", waarde: SITE.email, href: `mailto:${SITE.email}` },
  { icoon: "map-pin", naam: "Winkel", waarde: "Hermitage Mall, Unit 54 (boven de DA)", href: SITE.mapsUrl },
  { icoon: "clock", naam: "Openingstijden", waarde: "Maandag t/m zaterdag, 09:00 tot 21:00", href: null },
];

/** Blok onder het koopdeel van de productpagina. */
export const HULPBLOK = { titel: "Kom je er niet helemaal uit?", tekst: "Geen zorgen, we helpen je graag verder.", knop: "Stuur bericht via WhatsApp", knopTelefoon: "Stuur bericht" };

/** Naast de vragen op een productpagina. */
export const VRAGEN_CONTACT = {
  tekst: "Heb je een vraag? We helpen je graag verder. Dit zijn de vragen die we het vaakst krijgen, de rest staat bij alle vragen. Kom je er niet uit, neem dan contact met ons op.",
  link: { woord: "alle vragen", href: "/veelgestelde-vragen" },
};

export const WINKELBLOK = {
  titel: "Liever eerst ervaren?",
  tekst: "Bezoek onze winkel in Hermitage Mall en ervaar zelf het comfort van ons slaaptextiel.",
  punten: ["Persoonlijk advies op maat", "Probeer dekbedden en kussens zelf uit", "Makkelijk bereikbaar in Hermitage Mall"],
  adres: "Hermitage Mall, Unit 54 (boven de DA)",
  open: "Maandag t/m zaterdag, 09:00 tot 21:00",
};
