// Koers en bezorgkosten uit de winkel, voor wat er op een pagina staat. Afrekenen gebruikt dit niet: checkout.ts vraagt beide
// op het moment van bestellen zelf op en neemt zonder antwoord geen bestelling aan.
import "server-only";
import { cacheLife } from "next/cache";
import { vasteBedragen } from "@/config/omgeving";
import { RATES, setRates, type Rates } from "@/lib/money";
import { nietBewaren } from "./bewaren";
import { getEnv } from "./env";
import { getShopRates } from "./modules";
import { createWooClient } from "./woo";

/** De laatste koers die deze server van de winkel kreeg. Vóór het eerste antwoord: de ingebouwde koers. */
let laatsteGoede: Rates = RATES;

/**
 * De koers voor alle prijzen op de site. Demo: de ingebouwde koers. Anders die van de winkel (zie config/omgeving.ts), en zwijgt die, dan de
 * laatste goede. Zet de koers meteen klaar voor elke functie in lib/money.ts die geen koers meekrijgt.
 */
export async function koersVoorWeergave(): Promise<Rates> {
  if (!vasteBedragen()) laatsteGoede = (await getShopRates()) ?? laatsteGoede;
  const koers = vasteBedragen() ? RATES : laatsteGoede;
  setRates(koers);
  return koers;
}

/** Bezorgtarief, vijf minuten bewaard. Bij het bestellen vraagt de server het altijd vers op. */
async function cachedDelivery(): Promise<number | null> {
  "use cache";
  try {
    const env = getEnv();
    const m = await createWooClient(env).getShippingMethod(env.woo.shippingZoneId, env.woo.shippingInstanceId);
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    return m.enabled ? m.totalCents : null;
  } catch (e) {
    return nietBewaren(e);
  }
}
/** Wat bezorgen in de winkel kost, met BTW. null: de winkel antwoordt niet, of bezorgen staat uit. */
export const bezorgtarief = () => cachedDelivery().catch(() => null);

/**
 * Voor de teksten en de gestructureerde data: vasteVragen(await bezorgen()), voorwaarden(await bezorgen()) en
 * winkelgegevens(undefined, (await bezorgen()).kostenUsdCents). Kent de winkel geen bedrag, dan staat er ook geen in de tekst.
 */
export async function bezorgen(): Promise<{ kostenUsdCents?: number; koers: Rates }> {
  const [koers, tarief] = await Promise.all([koersVoorWeergave(), vasteBedragen() ? getEnv().demoShippingCents : bezorgtarief()]);
  return { koers, ...(tarief === null ? {} : { kostenUsdCents: tarief }) };
}
