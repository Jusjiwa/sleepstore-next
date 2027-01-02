// Verzoeken van de browser aan onze eigen routes. De server weigert alles wat niet aantoonbaar van deze site komt.

/** Kop voor eigen verzoeken. Een andere site kan hem niet meesturen: dat vraagt toestemming (CORS) en die geven we nooit. */
export const EIGEN_KOP = "x-sleepstore";

/** Wat de klant leest als een verzoek of een stukje van de site er niet doorheen komt. */
export const GEEN_VERBINDING = "Geen verbinding. Controleer je internet en probeer het opnieuw.";

/** POST met JSON, zoals elke route hier hem verwacht. */
export const postJson = (adres: string, inhoud: unknown, signal?: AbortSignal) =>
  fetch(adres, { method: "POST", headers: { "Content-Type": "application/json", [EIGEN_KOP]: "1" }, body: JSON.stringify(inhoud), signal });
