// Mijn account: alles gaat via SleepStore Core, altijd met het klantnummer uit de eigen ondertekende sessie.
import "server-only";
import { core, CoreError } from "./core";
import type { CorePath } from "./core-routes";
import { coreConfigured } from "./env";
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
  source: string;
  items: number;
}
export interface OrderDetail extends OrderListItem {
  orderKey: string;
  shippingTotal: string;
  fulfilment: "pickup" | "delivery";
  lines: { name: string; qty: number; total: string; productId: number; variationId: number }[];
  hasInvoice: boolean;
}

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
