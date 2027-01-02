// Bedrijfs- en betaalgegevens van SleepStore. Eén bron voor de hele site.
export const SITE = {
  name: "SleepStore",
  legalName: "SleepStore N.V.",
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://sleepstore.sr",
  /** Bron in de ordermeta, zodat kassa, december en deze site elkaars orders herkennen. */
  orderSource: "sleepstore_next",
  tagline: "Beddengoed voor de tropen",
  address: { line1: "Hermitage Mall, Unit 54", line2: "Boven de DA", city: "Paramaribo", country: "Suriname" },
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=SleepStore%20Hermitage%20Mall%20Paramaribo",
  hours: "Maandag t/m zaterdag 09:00 tot 21:00",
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
  /** VERVALLEN, alleen nog voor het oude components/PaymentScreen.tsx. Gebruik PAYMENT_TERM_DAYS uit lib/payment.ts. */
  paymentWindowHours: 72,
} as const;

/** WhatsApp link met een vraag over een product of onderwerp (met lidwoord: "de Jersey hoeslaken"). */
export const whatsappHelpUrl = (topic?: string) =>
  `${SITE.whatsapp.url}?text=${encodeURIComponent(topic ? `Hallo SleepStore, ik heb een vraag over ${topic}.` : "Hallo SleepStore, ik heb een vraag.")}`;

/** VERVALLEN, alleen nog voor het oude components/PaymentScreen.tsx. Gebruik view.whatsappUrl van getPaymentPage. */
export function whatsappProofUrl(orderNumber: string | null): string {
  const text = orderNumber
    ? `Hallo SleepStore, ik heb mijn betaling gedaan voor bestelling #${orderNumber}. Ik stuur mijn betaalbewijs mee.`
    : "[DEMO, geen echte bestelling] Hallo SleepStore, dit is een testbericht vanaf de demo van de nieuwe website.";
  return `${SITE.whatsapp.url}?text=${encodeURIComponent(text)}`;
}
