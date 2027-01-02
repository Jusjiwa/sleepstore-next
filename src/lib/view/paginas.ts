// Titel, omschrijving en vast adres van de losse pagina's. Gelijk aan PAGINAS en metadataVan() in src/lib/seo/paginas.ts van de
// catalogus: zodra die er is, wijst de import daarheen en kan dit bestand weg.
import type { Metadata } from "next";

export interface PaginaSeo {
  titel: string;
  omschrijving: string;
  pad: string;
}

export const PAGINAS = {
  vragen: { titel: "Veelgestelde vragen | SleepStore", omschrijving: "Antwoord op vragen over bestellen, betalen, ophalen, bezorgen, ruilen en maten bij SleepStore in Paramaribo.", pad: "/veelgestelde-vragen" },
  contact: { titel: "Contact en openingstijden | SleepStore", omschrijving: "Bel 468 000, stuur een WhatsApp bericht of kom langs in Hermitage Mall, Unit 54, Paramaribo. Open van maandag t/m zaterdag, 09:00 tot 21:00.", pad: "/contact" },
  voorwaarden: { titel: "Algemene voorwaarden | SleepStore", omschrijving: "De voorwaarden van SleepStore N.V. over bestellen, betalen, ophalen, bezorgen en terugbrengen binnen 3 dagen.", pad: "/algemene-voorwaarden" },
  recensies: { titel: "Recensies van klanten | SleepStore", omschrijving: "Lees wat klanten zeggen over SleepStore, onze winkel voor beddengoed in Hermitage Mall, Paramaribo.", pad: "/recensies" },
} satisfies Record<string, PaginaSeo>;

/** Next voegt openGraph niet samen met de layout: wat hier niet staat valt weg, dus ook de vaste velden. */
export const metadataVan = ({ titel, omschrijving, pad }: PaginaSeo): Metadata => ({
  title: { absolute: titel },
  description: omschrijving,
  alternates: { canonical: pad },
  openGraph: {
    title: titel,
    description: omschrijving,
    url: pad,
    siteName: "SleepStore",
    locale: "nl_SR",
    type: "website",
    images: [{ url: "/ontwerp/deelbeeld.jpg", width: 1200, height: 630, alt: "SleepStore, beddengoed voor de tropen" }],
  },
});
