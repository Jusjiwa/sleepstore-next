// De rijen op de contactpagina, letterlijk uit Paper (pagina 7). Iconen zijn Lucide namen.
import { SITE, whatsappHelpUrl } from "@/config/site";

export const CONTACT_KOP = { titel: "Contact", tekst: "Heb je een vraag? We helpen je graag verder." };

export interface Contactrij {
  icoon: "phone" | "message-circle" | "mail" | "map-pin" | "clock";
  naam: string;
  waarde: string;
  href: string | null;
}

export const CONTACTRIJEN: Contactrij[] = [
  { icoon: "phone", naam: "Bellen", waarde: SITE.phone.display, href: `tel:${SITE.phone.tel}` },
  { icoon: "message-circle", naam: "WhatsApp", waarde: "WhatsApp ons", href: whatsappHelpUrl() },
  { icoon: "mail", naam: "E-mail", waarde: SITE.email, href: `mailto:${SITE.email}` },
  { icoon: "map-pin", naam: "Winkel", waarde: SITE.adres.regel, href: SITE.mapsUrl },
  { icoon: "clock", naam: "Openingstijden", waarde: SITE.uren.lang, href: null },
];
