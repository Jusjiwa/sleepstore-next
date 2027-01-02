// Wat de schermen van Mijn account in de browser nodig hebben rond de sessie. De sessie zelf is een httpOnly cookie die
// geen enkel script kan lezen; hier staat alleen of er in deze browser is ingelogd. Dat bepaalt of het poppetje in de kop
// de pop-up opent of naar Mijn account gaat. Klopt het niet meer, dan toont Mijn account gewoon het inlogscherm.
import type { LoginInput, LoginResult } from "@/lib/server/login";
import { postJson } from "@/lib/verzoek";

/** Waar dat staat (localStorage). Het script in app/(prive)/account/delen.tsx leest het ook. */
export const INGELOGD = "ss_ingelogd";

export function onthoudIngelogd(ja: boolean) {
  try {
    if (ja) localStorage.setItem(INGELOGD, "1");
    else localStorage.removeItem(INGELOGD);
  } catch {
    // Opslag geblokkeerd: dan opent het poppetje altijd de pop-up.
  }
}
export function wasIngelogd(): boolean {
  try {
    return localStorage.getItem(INGELOGD) === "1";
  } catch {
    return false;
  }
}

/**
 * Laadt de pagina echt opnieuw, zodat er van de vorige klant niets in het geheugen achterblijft. De inhoud gaat eerst uit
 * beeld: bewaart de browser deze pagina voor de terugknop, dan bewaart hij een lege.
 */
export function laadOpnieuw(adres?: string) {
  document.body.hidden = true;
  if (adres) location.replace(adres);
  else location.reload();
}

const fout = (code: string, message: string, status = 503): LoginResult => ({ ok: false, code, message, status });

/** Stuurt één stap van inloggen of wijzigen naar de server. Gooit nooit een fout. */
export async function stuurStap(stap: LoginInput): Promise<LoginResult> {
  let res: Response;
  try {
    res = await postJson("/api/account/login", stap, AbortSignal.timeout(20_000));
  } catch {
    return fout("verbinding", "Geen verbinding. Controleer je internet en probeer het opnieuw.");
  }
  const r = (await res.json().catch(() => null)) as LoginResult | null;
  if (!r || typeof r.ok !== "boolean") return fout("storing", "Er ging iets mis. Probeer het opnieuw.");
  // De status staat niet in het antwoord zelf, zie api/account/login/route.ts.
  return r.ok ? r : { ...r, status: res.status };
}
