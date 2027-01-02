"use client";
// Browserkant van Google Analytics (GA4). Uit tot er buiten de demo een meet-ID is ingesteld (NEXT_PUBLIC_GA_ID);
// components/Tracking.tsx zet het aan. Geen toestemmingsvraag (keuze van de eigenaar, 23 november 2026).
//
// ponytail: tot gtag.js er is melden wij de paginaweergaven zelf (gaPageView). Daarna komen ze uit de standaardinstelling van
// GA4: "paginawijzigingen op basis van browsergeschiedenis" in Verbeterde meting. Zet de eigenaar die instelling uit,
// stuur dan hier zelf een page_view per routewissel.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    google_tag_manager?: unknown;
  }
}

let id = "";
let uit = false;
/** Gebeurtenissen van vóór het laden (een productpagina meldt zich eerder dan gtag er is): gaan mee zodra het kan. */
const pending: [string, Record<string, unknown>][] = [];

/** De uit-schakelaar van Google zelf: zolang deze aan staat verstuurt gtag niets voor dit meet-ID. */
const setOff = (off: boolean) => {
  if (id) (window as unknown as Record<string, boolean>)[`ga-disable-${id}`] = off;
};

/**
 * Zet Google Analytics aan of uit voor deze pagina; true als er gemeten mag worden. Een adres met een sleutel gaat niet
 * naar Google (lib/meten.ts). Daarna blijft het in dit tabblad uit tot de pagina opnieuw laadt, want de volgende
 * paginaweergave zou dat adres als vorige pagina meesturen.
 */
export function setAnalytics(gaId: string, mag: boolean) {
  id = gaId;
  uit ||= !mag;
  setOff(uit);
  return !uit;
}

/** Een gebeurtenis naar Google Analytics, bijvoorbeeld add_to_cart. Doet niets zolang Google Analytics uitstaat. */
export function gaEvent(name: string, params: Record<string, unknown>) {
  if (window.gtag) window.gtag("event", name, params);
  // Staat Google Analytics uit (demo, geen meet-ID), dan komt er nooit een gtag: de wachtrij blijft klein.
  else if (pending.length < 20) pending.push([name, params]);
}

let gezien = "";
/** Een paginaweergave van vóór gtag.js, met het adres van dat moment: klikt iemand snel door, dan zou Google alleen de tweede pagina zien. */
export function gaPageView() {
  if (window.google_tag_manager || gezien === location.pathname) return;
  gezien = location.pathname;
  gaEvent("page_view", { page_location: location.href, page_title: document.title });
}

/** Laadt gtag.js één keer, asynchroon en buiten het kritieke renderpad. */
export function loadAnalytics(gaId: string) {
  if (window.gtag) return;
  const dataLayer = (window.dataLayer ||= []);
  // gtag verwacht het arguments-object zelf, geen array: zo staat het in de code van Google.
  const gtag: NonNullable<Window["gtag"]> = function () {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments);
  };
  window.gtag = gtag;
  gtag("js", new Date());
  gtag("config", gaId, { send_page_view: false }); // staat al in de wachtrij, zie gaPageView
  for (const [name, params] of pending.splice(0)) gtag("event", name, params);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
  document.head.appendChild(script);
}
