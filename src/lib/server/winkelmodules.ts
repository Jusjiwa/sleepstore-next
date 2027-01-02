// Staan de onderdelen van SleepStore Core aan die een bestelling nodig heeft? GET /health (vanaf 0.12.0) noemt alles wat aan staat, dus
// ook de module die de voorraad pas na betaling afboekt en geen eigen route heeft.
import "server-only";
import { cacheLife } from "next/cache";
import { nietBewaren } from "./bewaren";
import { core } from "./core";

/** Zonder koers of betaalscherm kan niemand betalen; zonder "onbetaald" boekt een onbetaalde bestelling al voorraad af. */
export const MODULES_VOOR_BESTELLEN = ["koersen", "betaalbewijs", "onbetaald"];

async function cachedMissing(): Promise<string[] | null> {
  "use cache";
  try {
    const { modules } = await core<{ modules?: unknown }>("GET", "/health");
    cacheLife({ stale: 60, revalidate: 60, expire: 600 });
    // Geen lijst: Core is ouder dan 0.12.0. Dan weten we niets zeker en blijft bestellen dicht.
    return Array.isArray(modules) ? MODULES_VOOR_BESTELLEN.filter((m) => !modules.includes(m)) : MODULES_VOOR_BESTELLEN;
  } catch (e) {
    return nietBewaren(e);
  }
}

/** Hooguit een minuut oud. Leeg: alles staat aan. null: de winkel antwoordt niet. */
export const missingModules = () => cachedMissing().catch(() => null);
