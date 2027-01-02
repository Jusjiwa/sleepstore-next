import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { NextConfig } from "next";
import { doorverwijzingen } from "./src/config/doorverwijzingen";
import { fotoAdressen } from "./src/config/fotoadressen";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/**
 * De scripts die elke pagina laadt (React en Next zelf) bestaan uit functies die bijna allemaal meteen draaien. Chrome leest die
 * standaard twee keer: eerst vluchtig, en bij de eerste aanroep nog eens op de hoofdthread. Deze regel zegt dat ze meteen goed gelezen
 * mogen worden, buiten de hoofdthread: dat scheelt op een telefoon een blokkade van ongeveer 80 ms (gemeten, zie docs/structuur.md,
 * "Snelheid"). Andere browsers zien een gewone opmerking. Uitleg: https://v8.dev/blog/explicit-compile-hints
 */
const METEEN_LEZEN = "//# allFunctionsCalledOnLoad\n";
async function leesMeteen({ distDir }: { distDir: string }) {
  const { rootMainFiles } = JSON.parse(await readFile(join(distDir, "build-manifest.json"), "utf8")) as { rootMainFiles: string[] };
  for (const bestand of rootMainFiles) {
    const pad = join(distDir, bestand);
    const code = await readFile(pad, "utf8");
    if (!code.startsWith(METEEN_LEZEN)) await writeFile(pad, METEEN_LEZEN + code);
  }
}

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  compiler: { runAfterProductionCompile: leesMeteen },
  images: {
    formats: ["image/avif", "image/webp"],
    // Alleen voor lokaal kijken in een omgeving waar de server de winkel niet kan bereiken: foto's rechtstreeks laden.
    unoptimized: process.env.IMAGES_UNOPTIMIZED === "1",
    // Lokale foto's dragen ?v=<hash van de inhoud> (config/images.ts); zonder dit patroon weigert Next een adres met een query.
    localPatterns: [{ pathname: "/**" }],
    // Productfoto's komen uit de WordPress mediabibliotheek van de winkel.
    remotePatterns: fotoAdressen(process.env.WOOCOMMERCE_URL),
    // Lange cache voor geoptimaliseerde productfoto's: ze veranderen alleen bij een nieuwe deploy.
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  experimental: {
    // Advertentieverkeer bestaat vooral uit nieuwe bezoekers op trage verbindingen:
    // CSS inline scheelt een render-blocking request.
    inlineCss: true,
  },
  // De oude winkel schreef elk adres met een streep aan het eind. Next haalt die er normaal als eerste af en dat kost een
  // extra stap; nu komt een oud adres meteen goed uit en is de streep de laatste regel.
  skipTrailingSlashRedirect: true,
  redirects: async () => [...doorverwijzingen(), { source: "/:pad+/", destination: "/:pad+", permanent: true }],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // De checkout is functioneel en hoort niet in zoekresultaten.
      // strict-origin: geen pad met een bestelnummer of sleutel als vorige pagina, ook niet naar onze eigen winkelpagina's (daar
      // lezen meetscripts document.referrer). Niet no-referrer: dan valt bij een formulier de Origin weg die wij controleren.
      { source: "/account/:path*", headers: [{ key: "Referrer-Policy", value: "strict-origin" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }, { key: "Cache-Control", value: "private, no-store" }] },
      { source: "/afrekenen", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      // Het betaalscherm en de pagina voor een betaler hebben een sleutel in het adres: nooit indexeren, en de sleutel gaat door
      // strict-origin nooit mee als vorige pagina. Dezelfde reden als bij /account: een formulier moet de Origin meesturen.
      {
        source: "/bestelling/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
      {
        source: "/betalen/:path*",
        headers: [
          { key: "Referrer-Policy", value: "strict-origin" },
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
