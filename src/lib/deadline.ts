// Betaaltermijn van een onbetaalde bestelling: daarna vervalt hij en komt de voorraad weer vrij.
import { SITE } from "@/config/site";

/** Moment (ms) waarop de bestelling vervalt. Null als het aanmaakmoment onbekend of onleesbaar is. */
export function paymentDeadline(createdAt: string | undefined): number | null {
  const created = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(created) ? created + SITE.paymentWindowHours * 3_600_000 : null;
}

/**
 * "23 uur 59 min 58 sec", naar beneden afgerond op hele seconden. Minuten en seconden altijd met twee cijfers
 * zolang er een grotere eenheid voor staat, zodat de tekst niet verspringt tijdens het aftellen.
 * Null als de termijn voorbij is.
 */
export function remainingLabel(ms: number): string | null {
  const total = Math.floor(ms / 1000);
  if (total <= 0) return null;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, "0");
  if (h > 0) return `${h} uur ${two(m)} min ${two(s)} sec`;
  if (m > 0) return `${m} min ${two(s)} sec`;
  return `${s} sec`;
}

// Vaste tijdzone: de winkel werkt op Surinaamse tijd, en server en browser tonen zo precies dezelfde tekst.
const zone = { timeZone: "America/Paramaribo" } as const;
const day = new Intl.DateTimeFormat("nl-NL", { ...zone, weekday: "long", day: "numeric", month: "long" });
const time = new Intl.DateTimeFormat("nl-NL", { ...zone, hour: "2-digit", minute: "2-digit" });

/** "woensdag 18 november om 14:32 uur" in Surinaamse tijd. */
export const deadlineLabel = (ms: number) => `${day.format(ms)} om ${time.format(ms)} uur`;
