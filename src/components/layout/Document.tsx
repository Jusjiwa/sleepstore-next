// html, body, letters en globals.css, één keer voor de drie zones van de site: (winkel), (prive) en (kaal). Elke zone heeft
// een eigen root layout, zodat de overgang ertussen altijd een volledige paginalading is en meetscripts niet meereizen.
// Uitleg: docs/structuur.md.
import type { Metadata, Viewport } from "next";
import { Nunito_Sans, Tenor_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { SITE } from "@/config/site";
import { ALLOW_INDEXING } from "@/lib/flags";
import "@/app/globals.css";

// next/font haalt de letters bij de build op en serveert ze van ons eigen adres. Tenor Sans heeft een gewicht; Nunito
// Sans is een variabel bestand met alle gewichten (500, 600 en 700 samen in een download). De reserveletters krijgen
// dezelfde maten, zodat er niets verspringt als de echte letter binnenkomt.
const tenor = Tenor_Sans({ weight: "400", subsets: ["latin"], variable: "--font-tenor", display: "swap" });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

/** Wat elke pagina meekrijgt; een pagina vult zelf titel, omschrijving en adres in (metadataVan uit @/lib/seo). */
export const BASIS: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "SleepStore | Beddengoed voor de tropen in Paramaribo", template: "%s | SleepStore" },
  description: "Hoeslakens, dekbedden, dekbedovertrekken, lakensets en kussens voor warme nachten. Winkel in Hermitage Mall, Paramaribo. Gratis ophalen of zaterdag bezorgd.",
  openGraph: {
    siteName: "SleepStore",
    locale: "nl_SR",
    type: "website",
    images: [{ url: "/ontwerp/deelbeeld.jpg", width: 1200, height: 630, alt: "SleepStore, beddengoed voor de tropen" }],
  },
  twitter: { card: "summary_large_image" },
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: false },
};

/** Voor (prive) en (kaal): nooit in een zoekmachine, wat de instellingen ook zeggen. */
export const BASIS_VERBORGEN: Metadata = { ...BASIS, title: { default: "SleepStore", template: "%s | SleepStore" }, description: null, openGraph: null, robots: { index: false, follow: false } };

export const VENSTER: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export const Document = ({ children }: { children: ReactNode }) => (
  <html lang="nl" className={`${tenor.variable} ${nunito.variable} antialiased`}>
    <body className="flex min-h-dvh flex-col">{children}</body>
  </html>
);
