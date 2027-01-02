// De catalogus van de site: de vaste winkelstructuur (config/structure.ts) met de productgegevens uit WooCommerce.
import "server-only";
import { koersVoorWeergave } from "@/lib/server/winkelbedragen";
import { getCatalog } from "./source";
import { bouwWinkel, type WinkelProduct } from "./winkel";

/**
 * De eigen catalogus van de site (V1), met de koers van de winkel klaargezet voor elke prijs die hierna op de pagina komt. Lezen met
 * de functies uit ./winkel: kaartenIn, productpagina, laagstePrijs en zo.
 * Producten die nog niet in WooCommerce staan (sierkussens) hebben status "notConfigured". Ze zitten erbij in de demo en op
 * een preview, zodat de eigenaar het ontwerp ziet, en nooit op de echte winkel (VERCEL_ENV production).
 */
export async function winkel(): Promise<WinkelProduct[]> {
  const [producten] = await Promise.all([getCatalog(), koersVoorWeergave()]);
  return bouwWinkel(producten, { ontwerp: process.env.VERCEL_ENV !== "production" });
}
