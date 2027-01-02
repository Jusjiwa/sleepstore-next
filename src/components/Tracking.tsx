"use client";
// Alleen in de zone (winkel): src/app/(winkel)/layout.tsx. Meta Pixel, Google Analytics en Hotjar (overgenomen van de december site). Rendert niets. Er is geen cookiebalk
// (keuze van de eigenaar, 23 november 2026: de site richt zich op Suriname). Wat hier binnenkomt is al door lib/flags.ts
// gezeefd: in de demo en op een preview zijn alle drie leeg en gebeurt er niets, ook geen script van buiten.
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { loadAnalytics, setAnalytics } from "@/lib/ga-client";
import { configureTracking, initPixel, loadPixel, trackPageView } from "@/lib/meta-client";
import { magMeten, magOpnemen } from "@/lib/meten";

declare global {
  interface Window {
    hj?: ((...args: unknown[]) => void) & { q?: unknown[][] };
    _hjSettings?: { hjid: number; hjsv: number };
  }
}

const whenIdle = (start: () => void) => {
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 3000 });
  else setTimeout(start, 1500);
};

/** Dit tabblad stond op een adres met een sleutel: dan meten we niets meer tot de pagina opnieuw laadt. */
let gestopt = false;
/** Hotjar draait op deze pagina, en wij zetten hem aan. Niet window.hj zelf: zet iets anders die naam, dan zou afrekenen blijven herladen. */
let neemtOp = false;

/** Elke waarde is leeg als dat onderdeel uitstaat. */
export function Tracking({ pixelId, gaId, hotjarId }: { pixelId: string; gaId: string; hotjarId: string }) {
  const pathname = usePathname();

  useEffect(() => {
    gestopt ||= !magMeten(location.pathname, location.search);
    const active = pixelId !== "" && !gestopt;
    configureTracking({ active });
    // Meteen, niet pas bij het laden: op een adres met een sleutel gaat Google Analytics direct uit.
    const ga = gaId !== "" && setAnalytics(gaId, !gestopt);
    // De wachtrij van de Pixel staat meteen klaar, zodat de eerste ViewContent niet verloren gaat.
    if (active) {
      initPixel(pixelId);
      trackPageView(pathname);
    }
    if (!active && !ga) return;
    // De scripts zelf na de eerste render en buiten het kritieke pad laden; beide laden maar één keer.
    whenIdle(() => {
      if (active) loadPixel();
      if (ga) loadAnalytics(gaId);
    });
  }, [gaId, pathname, pixelId]);

  // Hotjar: eenmaal, buiten het kritieke pad. Volgt routewissels zelf, en is daarna niet meer uit te zetten. Komt de klant zo op
  // een pagina die hij niet mag opnemen (de terugknop naar afrekenen), dan laadt die pagina opnieuw, zonder Hotjar.
  useEffect(() => {
    const id = Number(hotjarId);
    if (!id || gestopt) return;
    if (!magOpnemen(location.pathname, location.search)) return void (neemtOp && location.reload());
    whenIdle(() => {
      if (window.hj || !magOpnemen(location.pathname, location.search)) return;
      const hj = function (...args: unknown[]) {
        (hj.q ||= []).push(args);
      } as NonNullable<Window["hj"]>;
      neemtOp = true;
      window.hj = hj;
      window._hjSettings = { hjid: id, hjsv: 6 };
      const script = document.createElement("script");
      script.async = true;
      script.src = `https://static.hotjar.com/c/hotjar-${id}.js?sv=6`;
      document.head.appendChild(script);
    });
  }, [hotjarId, pathname]);

  return null;
}

/** ViewContent: één keer per bekeken productpagina. */
export function ViewContent({ productId, name, priceCents }: { productId: number; name: string; priceCents: number }) {
  useEffect(() => {
    void import("@/lib/meta-client").then((m) => m.trackCommerce("ViewContent", [{ productId, variationId: 0, qty: 1, name, variant: "", priceCents }]));
  }, [productId, name, priceCents]);
  return null;
}
