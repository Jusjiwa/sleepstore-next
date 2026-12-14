// Controle op de lengte van een telefoonnummer, gedeeld door het afrekenformulier, de aanmeldpopup en de server.
// Zonder deze controle telde de landcode mee: "+597 123" had zes cijfers en werd goedgekeurd.

/**
 * Aantal cijfers van het nummer zónder landcode, voor de landen uit de keuzelijst (PhoneField).
 * Suriname: een vast nummer heeft 6 cijfers, een mobiel nummer 7 (nummerplan van de Telecommunicatie Autoriteit
 * Suriname, zoals gemeld aan de ITU). De andere landen staan ruim: liever een enkel te kort nummer doorlaten dan
 * een goed nummer weigeren.
 */
const NATIONAL_DIGITS: readonly (readonly [code: string, min: number, max: number])[] = [
  ["597", 6, 7], // Suriname
  ["592", 7, 7], // Guyana
  ["594", 9, 9], // Frans-Guyana
  ["599", 7, 8], // Curaçao en Caribisch Nederland
  ["297", 7, 7], // Aruba
  ["31", 9, 9], // Nederland
  ["32", 8, 9], // België
  ["55", 10, 11], // Brazilië
  ["1", 10, 10], // Verenigde Staten en Canada
];

export const PHONE_MESSAGE = "Vul een geldig telefoonnummer in.";
export const PHONE_MESSAGE_SR = "Vul je hele nummer in: een Surinaams nummer heeft 6 of 7 cijfers.";

/**
 * Null als het nummer kan kloppen, anders de melding voor de klant. Verwacht het volledige nummer zoals het
 * formulier het verstuurt ("+597 8123456"). Een nummer zonder plus (alleen een rechtstreeks verzoek aan de server
 * kan dat sturen) krijgt de algemene controle van 6 tot 15 cijfers.
 */
export function phoneProblem(value: string): string | null {
  const typed = value.trim();
  // Alleen cijfers, spaties, streepjes en haakjes, eventueel met een plus vooraan.
  if (!/^\+?[\d\s\-()]{1,22}$/.test(typed)) return PHONE_MESSAGE;
  const digits = typed.replace(/\D/g, "");
  if (!typed.startsWith("+")) return digits.length >= 6 && digits.length <= 15 ? null : PHONE_MESSAGE;
  const known = NATIONAL_DIGITS.find(([code]) => digits.startsWith(code));
  // Een landcode buiten de lijst (zelf getypt): de internationale grenzen, 8 tot 15 cijfers met landcode.
  if (!known) return digits.length >= 8 && digits.length <= 15 ? null : PHONE_MESSAGE;
  const [code, min, max] = known;
  const national = digits.length - code.length;
  if (national >= min && national <= max) return null;
  return code === "597" ? PHONE_MESSAGE_SR : PHONE_MESSAGE;
}
