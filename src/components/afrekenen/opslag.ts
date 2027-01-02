// Alles wat afrekenen in de browser bewaart, op één plek: uitloggen wist het met wisAfrekenen(). Getest in tests/afrekenopslag.test.ts.
import { lineKey, type CartLine } from "@/lib/cart";
import { nieuwId } from "@/lib/nieuw-id";

/** Wat de klant zelf typte, per tabblad. Nooit wat de winkel al van hem wist. */
export const INVOER = "ss_afrekenen_v1";
/** Of deze bestelling al als begonnen is gemeld aan de meetdiensten, per tabblad. */
export const BEGONNEN = "ss_checkout_begonnen_v1";
/** checkoutId met de mand waar het bij hoort. In localStorage, naast de mand: twee tabbladen met dezelfde mand delen één poging. */
const POGING = "ss_checkout_id_v1";

/** Opslag kan dicht staan (privévenster): dan werkt alles zonder onthouden, en bewaart deze pagina de poging zelf. */
const veilig = <T>(doe: () => T): T | null => {
  try {
    return doe();
  } catch {
    return null;
  }
};
export const lees = (sleutel: string) => veilig(() => sessionStorage.getItem(sleutel));
export const bewaar = (sleutel: string, waarde: string) => void veilig(() => sessionStorage.setItem(sleutel, waarde));
export const wis = (sleutel: string) => void veilig(() => sessionStorage.removeItem(sleutel));

/** Alleen als localStorage dicht staat. Anders wint altijd wat daar staat: een ander tabblad kan de bestelling al hebben gedaan. */
let hier: string | null = null;

/**
 * Het checkoutId voor deze mand. Zelfde mand, zelfde id: ook na een fout, na herladen en in een ander tabblad, dus nooit een
 * tweede bestelling. Een andere mand krijgt een nieuw id en loopt zo nooit tegen een eerdere bestelling op.
 */
export function pogingVoor(regels: Pick<CartLine, "productId" | "variationId" | "qty">[]): string {
  const mand = regels.map((l) => `${lineKey(l)}x${l.qty}`).sort().join();
  const staat = veilig(() => ({ tekst: localStorage.getItem(POGING) })) ?? { tekst: hier };
  const oud = veilig(() => JSON.parse(staat.tekst ?? "null") as { id?: unknown; mand?: unknown } | null);
  if (oud && oud.mand === mand && typeof oud.id === "string" && /^[0-9a-f-]{36}$/.test(oud.id)) return oud.id;
  const id = nieuwId();
  hier = JSON.stringify({ id, mand });
  veilig(() => localStorage.setItem(POGING, hier!));
  return id;
}

/** Na een gelukte bestelling, of als de klant bewust nog een bestelling wil: de volgende keer een nieuw checkoutId. */
export function nieuwePoging() {
  hier = null;
  veilig(() => localStorage.removeItem(POGING));
  wis(BEGONNEN);
}

/** Na een gelukte bestelling en bij uitloggen: er blijft niets van de klant achter. */
export function wisAfrekenen() {
  nieuwePoging();
  wis(INVOER);
}
