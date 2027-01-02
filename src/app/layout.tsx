import type { Metadata, Viewport } from "next";
import { Nunito_Sans, Tenor_Sans } from "next/font/google";
import { Suspense } from "react";
import { LazyCart } from "@/components/cart/LazyCart";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { SITE } from "@/config/site";
import { Tracking } from "@/components/Tracking";
import { ALLOW_INDEXING, GA_ID, HOTJAR_ID, IS_DEMO, META_PIXEL_ID } from "@/lib/flags";
import "./globals.css";

// next/font haalt de letters bij de build op en serveert ze van ons eigen adres. Tenor Sans heeft een gewicht; Nunito
// Sans is een variabel bestand met alle gewichten (500, 600 en 700 samen in een download). De reserveletters krijgen
// dezelfde maten, zodat er niets verspringt als de echte letter binnenkomt.
const tenor = Tenor_Sans({ weight: "400", subsets: ["latin"], variable: "--font-tenor", display: "swap" });
const nunito = Nunito_Sans({ subsets: ["latin"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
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

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className={`${tenor.variable} ${nunito.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <a href="#inhoud" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
          Naar de inhoud
        </a>
        <Header />
        {/* De ruimte onder de laatste sectie hoort bij de pagina, niet bij de footer. */}
        <main id="inhoud" className="flex-1 pb-(--sectie)">
          {children}
        </main>
        <Footer />
        <Suspense fallback={null}>
          <LazyCart demo={IS_DEMO} />
          {/* Rendert alleen als er iets te meten valt: in de demo en op een preview zijn alle ID's leeg. */}
          {(META_PIXEL_ID || GA_ID || HOTJAR_ID) && <Tracking pixelId={META_PIXEL_ID} gaId={GA_ID} hotjarId={HOTJAR_ID} />}
        </Suspense>
      </body>
    </html>
  );
}
