// Gegevens van de winkel in "use cache" zonder dat een winkel die zwijgt de bouw stopt.
import "server-only";
import { cacheLife } from "next/cache";

/**
 * Aanroepen in de catch van een functie met "use cache".
 *
 * Tijdens next build breekt elke fout uit "use cache" de hele bouw af, ook als de aanroeper hem opvangt. Dan bewaren we dus
 * "niets", heel kort: de pagina probeert het een minuut later zelf opnieuw. expire blijft boven vijf minuten, anders maakt
 * Next er een gat van dat bij elk bezoek wordt berekend.
 *
 * Op de draaiende site gooien we wel: Next bewaart een fout niet, dus de vorige goede waarde blijft staan tot hij verloopt.
 */
export function nietBewaren(fout: unknown): null {
  if (process.env.NEXT_PHASE !== "phase-production-build") throw fout;
  console.warn("[winkel] geen antwoord tijdens de bouw", fout instanceof Error ? fout.message : "");
  cacheLife({ stale: 60, revalidate: 60, expire: 600 });
  return null;
}
