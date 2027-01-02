// Teksten van /contact, letterlijk uit Paper (pagina 6). Voorlopige plek: dezelfde vorm staat straks in src/content/contact.ts.
import { SITE, whatsappHelpUrl } from "@/config/site";

export interface Contactrij {
  icoon: "phone" | "message-circle" | "mail" | "map-pin" | "clock";
  naam: string;
  waarde: string;
  href: string | null;
}

export const CONTACT_KOP = { titel: "Contact", tekst: "Heb je een vraag? We helpen je graag verder." };

export const CONTACTRIJEN: Contactrij[] = [
  { icoon: "phone", naam: "Bellen", waarde: SITE.phone.display.replace("-", " "), href: `tel:${SITE.phone.tel}` },
  { icoon: "message-circle", naam: "WhatsApp", waarde: "WhatsApp ons", href: whatsappHelpUrl() },
  { icoon: "mail", naam: "E-mail", waarde: SITE.email, href: `mailto:${SITE.email}` },
  { icoon: "map-pin", naam: "Winkel", waarde: "Hermitage Mall, Unit 54 (boven de DA)", href: SITE.mapsUrl },
  { icoon: "clock", naam: "Openingstijden", waarde: "Maandag t/m zaterdag, 09:00 tot 21:00", href: null },
];
