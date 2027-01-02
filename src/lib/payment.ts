// Gedeeld contract tussen het betaalscherm, de pagina voor een betaler en de server. Geen geheimen, ook te gebruiken in
// de browser. De afspraken met SleepStore Core staan in docs/contracts/betaalbewijs.md, de functies in docs/server-api.md.

export type Currency = "SRD" | "USD" | "EUR";
/** open: bankgegevens tonen. soldout: nog niet betaald en iets is op. */
export type PaymentState = "open" | "soldout" | "paid" | "cancelled";

export interface PaymentProof {
  id: number;
  /** ISO tijdstip van ontvangst, zie receivedLabel. */
  at: string;
  /** new: wordt gecontroleerd. ok: gecontroleerd. */
  status: "new" | "ok" | "rejected";
  /** Met deze soort link gestuurd. false: gestuurd door iemand anders, via WhatsApp of door de winkel. */
  mine: boolean;
  pdf: boolean;
  /** Alleen bij rejected. */
  reason?: ProofReason;
}
export type ProofReason = "unreadable" | "amount" | "missing";

export interface Transfer {
  bank: string;
  beneficiary: string;
  /** "Bestelling 12345": de omschrijving bij de overschrijving. */
  description: string;
  /** label is om te tonen, copy om te kopiëren. Een munt zonder vastgelegde koers ontbreekt. */
  options: { currency: Currency; account: string; label: string; copy: string }[];
}

interface PaymentBase {
  /** demo: er bestaat geen bestelling, laat dat duidelijk zien. */
  mode: "demo" | "live";
  state: PaymentState;
  /** Bestelnummer voor de klant; "DEMO" in de demo. */
  number: string;
  amounts: { usdCents: number; srd: number | null; eur: number | null };
  proofs: PaymentProof[];
  canUpload: boolean;
  /** Knop "Stuur betaalbewijs via WhatsApp"; null: knop niet tonen. */
  whatsappUrl: string | null;
  /** Bankgegevens; null: niet tonen. Alleen gevuld bij state open. */
  transfer: Transfer | null;
}

export interface CustomerPaymentView extends PaymentBase {
  payer: false;
  createdAt: string | null;
  fulfilment: "pickup" | "delivery";
  /** totalCents is na puntenkorting. productId en variationId alleen als Core ze meestuurt (voor de foto). */
  lines: { name: string; qty: number; totalCents: number; productId?: number; variationId?: number }[];
  shippingCents: number;
  /** Adres voor "Laat iemand anders betalen", zonder domein; null: link niet tonen. */
  payerPath: string | null;
  /** Namen van wat er niet meer is. */
  soldOut: string[];
  /** Vervallen bestelling terughalen. until is een dag: "2027-01-16", zie dayLabel. */
  restore: { can: boolean; until: string } | null;
  /** De klant haalt hem terug; hij wordt weer actief zodra er een bewijs is. */
  restoring: boolean;
  /** Punten die deze bestelling oplevert: hele dollars aan producten. */
  points: number;
  /** Spaarpunten die de klant hierbij gebruikte en de korting daarvan, al verwerkt in lines en amounts. null: geen. */
  spent?: { used: number; discountCents: number } | null;
  /** Hoort de bestelling bij een account? Ontbreekt bij een oudere Core. */
  account?: boolean;
  /** De munt die de klant bij het bestellen koos. PaymentPage.currency houdt hier al rekening mee. */
  chosenCurrency?: Currency | null;
}
/** Wat iemand anders die betaalt te zien krijgt. Nooit iets over de klant of de producten. */
export interface PayerPaymentView extends PaymentBase {
  payer: true;
}

/** Wat een scherm moet meesturen bij uploaden, weghalen en terughalen. */
export type PaymentAccess = { order: number; key: string } | { order: number; code: string };

export type PaymentPage =
  | { status: "ok"; view: CustomerPaymentView; access: { order: number; key: string }; currency: Currency | null; signedIn: boolean }
  | { status: "not_found" | "unavailable" };
export type PayerPage = { status: "ok"; view: PayerPaymentView; access: { order: number; code: string } } | { status: "not_found" | "unavailable" };

/** Fout van een route. message mag zo op het scherm. */
export interface ApiError {
  ok: false;
  code: string;
  message: string;
  /** Alleen bij ssc_restore_soldout. */
  soldOut?: string[];
}
export type ProofUploadResponse = { ok: true; proof: PaymentProof; token: string; restored: boolean } | ApiError;
export type RestoreResponse = { ok: true; view: CustomerPaymentView } | ApiError;

// Uploaden
/** Grootste bestand. Kaal versturen als FormData, nooit als base64 in JSON: dat is een derde groter en past dan niet door Vercel. */
export const PROOF_MAX_BYTES = 4 * 1024 * 1024;
/**
 * Vercel weigert elk verzoek boven 4,5 MB zelf, met een kale 413 zonder onze melding. Ruim daaronder, met 100 kB voor de andere
 * velden. Controleer de grootte dus ook in de browser, en toon PROOF_TOO_LARGE ook bij een 413 zonder JSON.
 */
export const PROOF_MAX_REQUEST_BYTES = PROOF_MAX_BYTES + 100_000;
export const PROOF_TOO_LARGE = "Dit bestand is te groot. Stuur een schermafbeelding.";
export const PROOF_ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";

/** Betaaltermijn die de klant leest. Het systeem wacht langer; dat staat nergens op het scherm. */
export const PAYMENT_TERM_DAYS = 3;

export const isCurrency = (v: unknown): v is Currency => v === "SRD" || v === "USD" || v === "EUR";

/** De toestanden die de demo kan laten zien: /bestelling/1?demo=bewijs en /betalen/1?demo=bewijs. Buiten de demo doet dit niets. */
export const DEMO_PAYMENTS = [
  "open", "bezorgen", "bewijs", "bewijsander", "gecontroleerd", "afgekeurd", "onleesbaar", "nietontvangen", "vol",
  "uitverkocht", "betaald", "vervallen", "vervallenlaat", "vervallenuitverkocht", "teruggehaald", "nietgevonden", "storing",
] as const;
export type DemoPayment = (typeof DEMO_PAYMENTS)[number];

// Vaste tijdzone: de winkel werkt op Surinaamse tijd, en server en browser tonen zo precies dezelfde tekst.
const zone = "America/Paramaribo";
const day = new Intl.DateTimeFormat("nl-NL", { timeZone: zone, day: "numeric", month: "long" });
const time = new Intl.DateTimeFormat("nl-NL", { timeZone: zone, hour: "2-digit", minute: "2-digit" });

/** "4 januari, 11:05" in Surinaamse tijd. */
export const receivedLabel = (iso: string) => `${day.format(new Date(iso))}, ${time.format(new Date(iso))}`;
/** "2027-01-16" wordt "16 januari". */
export const dayLabel = (ymd: string) => day.format(new Date(`${ymd}T15:00:00Z`));
