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
  // Te herkennen is altijd goed, ook "+597 5978123456" (landcode gekozen en nog eens getypt).
  if (typed.length <= 30 && normalizePhone(typed)) return null;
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

/** Landcode, minste en meeste cijfers daarna. De nul vooraan (binnenlands kiezen) valt weg. */
const TRUNK_ZERO: readonly (readonly [code: string, min: number, max: number])[] = [
  ["31", 9, 9], ["32", 8, 9], ["33", 9, 9], ["44", 9, 10], ["49", 7, 11],
  ["592", 7, 7], ["594", 9, 9], ["599", 7, 8], ["297", 7, 7], ["55", 10, 11], ["1", 10, 10],
];

export interface Phone {
  /** Alleen cijfers, met landcode: 5978123456. */
  digits: string;
  /** Kan een code via WhatsApp krijgen (dus geen vast nummer). */
  whatsapp: boolean;
}

/**
 * Eén schrijfwijze voor telefoonnummers, of null als het nummer onduidelijk is (niet raden). Zelfde regels als SSC_Phone
 * in de plugin SleepStore Core; beide draaien op wordpress-plugin/sleepstore-core/tests/phone-cases.json. Wijzig ze samen.
 */
export function normalizePhone(raw: string): Phone | null {
  const s = raw
    .replace(/[\p{Cf}\p{Cc}]+/gu, "")
    .replace(/[\p{Z}\p{Pd}.\u2212]+/gu, "")
    .replace(/(.)\(0\)/g, "$1") // geen lookbehind: oudere iPhones kennen dat niet
    .replace(/[()]/g, "");
  if (!/^\+?[0-9]{6,20}$/.test(s)) return null;
  if (s.startsWith("+")) return international(s.replace(/^\+(00)?/, ""));
  if (s.startsWith("00")) return international(s.slice(2));
  // Zonder landcode: alleen vormen die maar één ding kunnen betekenen. 0597 met 6 cijfers is ook een Nederlands netnummer.
  const sr = /^0?([6-9][0-9]{6}|[2-5][0-9]{5})$/.exec(s);
  if (sr) return international(`597${sr[1]}`);
  if (/^(597[0-9]{6,8}|0597[6-9][0-9]{6})$/.test(s)) return international(s.replace(/^0/, ""));
  const nl = /^(?:310?|0)(6[0-9]{8})$/.exec(s);
  return nl ? international(`31${nl[1]}`) : null;
}

function international(d: string): Phone | null {
  if (d.startsWith("597")) {
    const m = /^597(?:597)?0?([6-9][0-9]{6}|[2-5][0-9]{5})$/.exec(d);
    return m ? { digits: `597${m[1]}`, whatsapp: /^[78][0-9]{6}$/.test(m[1]) } : null;
  }
  const known = TRUNK_ZERO.find(([code]) => d.startsWith(code));
  if (!known) return /^[1-9][0-9]{7,14}$/.test(d) ? { digits: d, whatsapp: true } : null;
  const [code, min, max] = known;
  const n = d.slice(code.length).replace(/^0/, "");
  if (n.length < min || n.length > max || n.startsWith("0")) return null;
  return { digits: code + n, whatsapp: code !== "31" || n.startsWith("6") };
}
