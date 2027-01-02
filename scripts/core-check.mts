// Draait vanzelf vóór elke build: heeft SleepStore Core op de winkel alles wat deze versie van de site nodig heeft?
// Zo niet, dan stopt de build en blijft de vorige site gewoon staan. Volgorde dus altijd: eerst de plugin, dan de site.
// Is de winkel niet ingesteld (demo) of even niet bereikbaar, dan houdt dit niets tegen.
import { CORE_ROUTES, MODULE_ROUTES, missingRoutes, NODIG_VOOR_BESTELLEN } from "../src/lib/server/core-routes.ts";

const base = (process.env.WOOCOMMERCE_URL ?? "").trim().replace(/\/+$/, "");
if (!base || process.env.DEMO_MODE !== "false") {
  console.log("SleepStore Core: niet nagekeken (demo of geen winkel ingesteld).");
} else {
  // De lijst met routes is openbaar in WordPress; er gaat geen sleutel mee.
  const res = await fetch(`${base}/wp-json/sleepstore/v1`, { cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => null);
  const index = await res?.json().catch(() => null);
  if (!res || res.status >= 500 || !index) {
    console.warn("SleepStore Core: winkel niet bereikbaar, niet nagekeken.");
  } else {
    const missing = missingRoutes(index, [...new Set([...CORE_ROUTES, ...NODIG_VOOR_BESTELLEN])]);
    const off = missingRoutes(index, MODULE_ROUTES).filter((r) => !missing.includes(r));
    if (off.length) console.warn(`SleepStore Core: deze onderdelen staan uit op de winkel, de site laat ze weg: ${off.join(", ")}`);
    if (missing.length) {
      console.error(`SleepStore Core op de winkel past niet bij deze site: de plugin is te oud, of de module Betaalbewijs of Koersen staat uit. Ontbreekt: ${missing.join(", ")}`);
      process.exit(1);
    }
    console.log("SleepStore Core: past bij deze site.");
  }
}
