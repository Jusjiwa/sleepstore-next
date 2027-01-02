// Mijn account: alles gaat via SleepStore Core, altijd met het klantnummer uit de eigen ondertekende sessie.
import "server-only";
import { SITE } from "@/config/site";
import type { PaymentProof } from "@/lib/payment";
import { core, CoreError } from "./core";
import type { CorePath } from "./core-routes";
import { coreConfigured } from "./env";
import { getPoints, redeemPoints, type PointsOverview } from "./modules";
import { readSession } from "./session";

export interface Me {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  /** Het bevestigde nummer, of anders het nummer dat ooit is ingevuld. */
  phone: string;
  verifiedPhone: string | null;
  emailVerified: boolean;
  waMarketing: boolean;
  mailMarketing: boolean;
  address: { street: string; district: string };
}
export interface OrderListItem {
  id: number;
  number: string;
  status: string;
  date: string | null;
  total: string;
  currency: string;
  paid: boolean;
  /** "kassa" is in de winkel gekocht, al het andere online; zie sourceLabel. */
  source: string;
  items: number;
  /** false: toon de knop Factuur niet. */
  hasInvoice: boolean;
  // Hieronder: nieuw in versie 2 van het contract. Een oudere Core stuurt ze alleen bij één bestelling of helemaal niet.
  /** Voor het betaalscherm, zie payPageHref. */
  orderKey?: string;
  shippingTotal?: string;
  /** Korting in dollars, zoals "10". */
  discount?: string;
  /** Bedragen tegen de koers van de bestelling. null: geen koers vastgelegd (winkel en oude site), reken dan niets om. */
  amounts?: { srd: number; eur: number } | null;
  /** Vervallen bestelling die terug te halen is, tot en met `until` (2027-01-16). null: niet van toepassing. */
  restore?: { can: boolean; until: string } | null;
}
export interface OrderDetail extends OrderListItem {
  orderKey: string;
  shippingTotal: string;
  fulfilment: "pickup" | "delivery";
  lines: { name: string; qty: number; total: string; productId: number; variationId: number }[];
  /** Korting in dollars, zoals "10". Met punten: pointsUsed is dan hoger dan 0. */
  discount: string;
  pointsUsed: number;
  /** Eigen betaalbewijzen; bekijken via /api/account/bewijs/{proof.id}. Ontbreekt als betaalbewijs uit staat. */
  proofs?: PaymentProof[];
}

export const sourceLabel = (o: Pick<OrderListItem, "source">) => (o.source === "kassa" ? "In de winkel" : "Online");

/** Adres voor "Nu betalen", of null als er niets te betalen is op de site. Gebruik een gewone <a>, geen <Link>. */
export const payHref = (o: Pick<OrderListItem, "id" | "status" | "source">) =>
  o.source === SITE.orderSource && (o.status === "pending" || o.status === "on-hold") ? `/api/account/betalen/${o.id}` : null;

/**
 * Adres van het betaalscherm als de ordersleutel in de lijst zit, voor een vervallen bestelling die terug te halen is (restore.can).
 * Null zonder sleutel. Zet het adres nooit in een logboek: de sleutel geeft toegang.
 */
export const payPageHref = (o: Pick<OrderListItem, "id" | "source" | "orderKey">) =>
  o.source === SITE.orderSource && o.orderKey ? `/bestelling/${o.id}?key=${encodeURIComponent(o.orderKey)}` : null;

export const STATUS_TEXT: Record<string, string> = {
  pending: "Wacht op je betaling",
  "on-hold": "Wacht op je betaling",
  processing: "Betaald, we maken het klaar",
  completed: "Afgerond",
  cancelled: "Geannuleerd",
  refunded: "Terugbetaald",
  failed: "Niet gelukt",
};

export const accountsAvailable = () => coreConfigured();

/** Vraagt iets op voor de ingelogde klant. Null als er geen (geldige) sessie is. */
async function asCustomer<T>(path: CorePath<"GET">): Promise<T | null> {
  if (!accountsAvailable()) return null;
  const s = await readSession();
  if (!s) return null;
  try {
    return await core<T>("GET", path, { query: { customer: s.customerId, v: s.sessionVersion } });
  } catch (e) {
    if (e instanceof CoreError && (e.status === 401 || e.status === 404)) return null;
    throw e;
  }
}

export const getMe = () => asCustomer<Me>("/me");
export const getOrders = async () => (await asCustomer<OrderListItem[]>("/me/orders")) ?? [];
export const getOrder = (id: number) => asCustomer<OrderDetail>(`/me/orders/${id}`);
export const getInvoice = (id: number) => asCustomer<{ filename: string; pdf: string }>(`/me/orders/${id}/invoice`);

/** Het betaalscherm van een eigen, nog niet betaalde bestelling. Null als die er niet is. */
export async function payPath(id: number): Promise<string | null> {
  const o = await getOrder(id);
  return o && payHref(o) ? `/bestelling/${o.id}?key=${encodeURIComponent(o.orderKey)}` : null;
}

/** Alleen de twee soorten die Core bewaart: een ander type geven we nooit door aan de browser. */
export async function getProofFile(id: number): Promise<{ mime: "image/jpeg" | "application/pdf"; data: Buffer } | null> {
  const f = await asCustomer<{ mime: string; file: string }>(`/me/proofs/${id}`);
  return f && (f.mime === "image/jpeg" || f.mime === "application/pdf") ? { mime: f.mime, data: Buffer.from(f.file, "base64") } : null;
}

/** Spaarpunten met winkelcodes en geschiedenis. Null: niet ingelogd, of sparen staat uit (laat het blok dan weg). */
export async function getMyPoints(): Promise<PointsOverview | null> {
  const s = accountsAvailable() ? await readSession() : null;
  if (!s) return null;
  try {
    const p = await getPoints(s);
    // Onder nul kan: een bestelling is geannuleerd nadat de punten waren uitgegeven. available en usable zijn dan al 0 (Core).
    return { ...p, total: Math.max(0, p.total) };
  } catch (e) {
    if (e instanceof CoreError) return null;
    throw e;
  }
}

// Hieronder gooit alles CoreError; message mag op het scherm. Bedoeld voor server actions.
async function required() {
  const s = await readSession();
  if (!s) throw new CoreError("ssc_session", "Log eerst in.", 401);
  return s;
}

/** Alleen wat er staat wordt gewijzigd. Een bevestigd nummer of mailadres wijzigt alleen met codes, zie loginStep. */
export type MeUpdate = Partial<Pick<Me, "firstName" | "lastName" | "phone" | "waMarketing" | "mailMarketing"> & Me["address"]>;
export async function updateMe(change: MeUpdate): Promise<Me> {
  const s = await required();
  return core<Me>("POST", "/me", { query: { customer: s.customerId, v: s.sessionVersion }, body: change });
}

/** Maakt een code van 5 dollar voor in de winkel. key: een uuid per druk op de knop; bij opnieuw proberen dezelfde, dan komt dezelfde code terug. */
export async function redeemMyPoints(key: string) {
  if (!/^[\w-]{16,64}$/.test(key)) throw new CoreError("ssc_key", "Ververs de pagina en probeer het opnieuw.", 400);
  return redeemPoints(await required(), key);
}
