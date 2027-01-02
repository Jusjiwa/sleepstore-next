// Staan de onderdelen van SleepStore Core aan die een bestelling nodig heeft? WordPress geeft de lijst met routes openbaar, zonder
// sleutel; van een module die uit staat ontbreken de routes.
import "server-only";
import { cacheLife } from "next/cache";
import { nietBewaren } from "./bewaren";
import { missingRoutes, NODIG_VOOR_BESTELLEN } from "./core-routes";
import { getEnv } from "./env";

async function cachedMissing(): Promise<string[] | null> {
  "use cache";
  try {
    const res = await fetch(`${getEnv().woo.url}/wp-json/sleepstore/v1`, { headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    const index = (await res.json()) as Parameters<typeof missingRoutes>[0] | null;
    // 404 met een lijst bestaat niet: staat de hele plugin uit, dan kent WordPress dit adres niet en ontbreekt alles.
    if (res.status !== 404 && !(res.ok && index?.routes)) throw new Error(`core_index_${res.status}`);
    cacheLife({ stale: 60, revalidate: 60, expire: 600 });
    return missingRoutes(res.ok ? index! : {}, NODIG_VOOR_BESTELLEN);
  } catch (e) {
    return nietBewaren(e);
  }
}

/** Hooguit een minuut oud. Leeg: alles staat aan. null: de winkel antwoordt niet. */
export const missingModules = () => cachedMissing().catch(() => null);
