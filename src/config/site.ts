// Bedrijfs- en betaalgegevens van SleepStore. Eén bron voor de hele site: adres, uren, nummers en rekeningen staan nergens anders.
const UNIT = "Hermitage Mall, Unit 54";
const UREN = { van: "09:00", tot: "21:00" };
const OPEN = `${UREN.van} tot ${UREN.tot}`;

export const SITE = {
  name: "SleepStore",
  legalName: "SleepStore N.V.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://sleepstore.sr",
  /** Bron in de ordermeta, zodat kassa, december en deze site elkaars orders herkennen. */
  orderSource: "sleepstore_next",
  tagline: "Beddengoed voor de tropen",
  address: { line1: UNIT, line2: "Boven de DA", city: "Paramaribo", country: "Suriname" },
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=SleepStore%20Hermitage%20Mall%20Paramaribo",
  /** Het adres in een regel en midden in een zin. */
  adres: { regel: `${UNIT} (boven de DA)`, stad: `${UNIT} (boven de DA), Paramaribo`, zin: `${UNIT}, boven de DA, in Paramaribo` },
  hours: `Maandag t/m zaterdag ${OPEN}`,
  uren: { ...UREN, open: OPEN, kort: `Ma t/m za, ${OPEN}`, lang: `Maandag t/m zaterdag, ${OPEN}`, zin: `van maandag tot en met zaterdag, van ${OPEN}` },
  /** Zoveel dagen na ontvangst kan een product terug. De termijn om te betalen staat in lib/payment.ts. */
  retourDagen: 3,
  whatsapp: { number: "31850602269", display: "+31 85 060 2269", url: "https://wa.me/31850602269" },
  phone: { display: "468 000", tel: "+597468000" },
  email: "klantenservice@sleepstore.sr",
  socials: [
    { name: "Facebook", url: "https://www.facebook.com/sleepstore.sr" },
    { name: "Instagram", url: "https://www.instagram.com/sleepstore.sr" },
    { name: "TikTok", url: "https://www.tiktok.com/@sleepstore.sr" },
  ] as const,
  bank: {
    name: "DSB",
    beneficiary: "SleepStore N.V.",
    accounts: { SRD: "11709898", USD: "11709928", EUR: "11709936" },
  },
} as const;

/** WhatsApp link met een vraag over een product of onderwerp (met lidwoord: "de Jersey hoeslaken"). */
export const whatsappHelpUrl = (topic?: string) =>
  `${SITE.whatsapp.url}?text=${encodeURIComponent(topic ? `Hallo SleepStore, ik heb een vraag over ${topic}.` : "Hallo SleepStore, ik heb een vraag.")}`;
