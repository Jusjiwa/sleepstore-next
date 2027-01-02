// Remt het raden van betaallinks af (D15): Core telt zelf niet, dat is de taak van de site. payment.ts gebruikt dit bij elk verzoek met
// een sleutel of betaalcode, dus /bestelling, /betalen en de routes onder /api/betaling hoeven niets te doen.
import "server-only";
import { headers } from "next/headers";
import { CoreError } from "./core-error";
import { getEnv } from "./env";
import { counted, rateLimit } from "./rate-limit";

const HOUR = 60 * 60_000;
// Ruim: mobiele klanten delen vaak een adres, en een goede link telt nooit mee.
const PER_IP = 30;
const PER_ORDER = 30;

/** Dezelfde regel als clientIp in request.ts; een pagina heeft geen Request. */
async function visitor(): Promise<string> {
  const h = await headers().catch(() => null);
  return h?.get("x-forwarded-for")?.split(",")[0]?.trim() || h?.get("x-real-ip") || "unknown";
}

/**
 * Alleen foute links tellen. Dicht na PER_IP per uur vanaf één adres. Kreeg een bestelling er samen PER_ORDER, dan is hij ook dicht voor wie zelf
 * al een foute link had; wie meteen de goede link opent komt er altijd in, anders kon iemand het betaalscherm van een ander sluiten.
 */
export async function metLinkrem<T>(order: number, doe: () => Promise<T>): Promise<T> {
  if (getEnv().demoMode) return doe();
  const ip = `link-ip:${await visitor()}`;
  const bestelling = `link-order:${order}`;
  const eigen = counted(ip);
  if (eigen >= PER_IP || (eigen > 0 && counted(bestelling) >= PER_ORDER)) throw new CoreError("rate_limited", "Te veel pogingen. Probeer het later opnieuw.", 429);
  try {
    return await doe();
  } catch (e) {
    if (e instanceof CoreError && e.code === "ssc_not_found") {
      rateLimit(ip, PER_IP, HOUR);
      rateLimit(bestelling, PER_ORDER, HOUR);
    }
    throw e;
  }
}
