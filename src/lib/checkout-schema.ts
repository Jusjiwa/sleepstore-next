// Gedeeld contract tussen de afrekenpagina (client) en de API route (server).
import { z } from "zod";
import { MAX_LINES, MAX_QTY_PER_LINE } from "./cart";
import { phoneProblem } from "./phone";

const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, "Dit is te lang.");
const lineSchema = z.object({
  productId: z.number().int().positive(),
  /** 0 bij een product zonder varianten. */
  variationId: z.number().int().nonnegative(),
  qty: z.number().int().min(1).max(MAX_QTY_PER_LINE),
});

export const customerSchema = z.object({
  firstName: text(1, 60, "Vul je voornaam in."),
  lastName: text(1, 60, "Vul je achternaam in."),
  phone: z
    .string()
    .trim()
    .superRefine((v, ctx) => {
      const problem = phoneProblem(v);
      if (problem) ctx.addIssue({ code: "custom", message: problem });
    }),
  email: z.string().trim().toLowerCase().max(120, "Dit is te lang.").pipe(z.email("Vul een geldig e-mailadres in.")),
});

export const fulfilmentSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("pickup") }),
  z.object({
    method: z.literal("delivery"),
    street: text(3, 120, "Vul je straat en huisnummer in."),
    district: z.string().trim().max(120, "Dit is te lang.").optional().default(""),
  }),
]);

export const checkoutRequestSchema = z.object({
  /** Unieke id per bestelpoging; blijft gelijk bij een nieuwe poging, zodat er geen dubbele order ontstaat. */
  checkoutId: z.uuid(),
  lines: z.array(lineSchema).min(1).max(MAX_LINES),
  customer: customerSchema,
  fulfilment: fulfilmentSchema,
  /** Het totaal (USD centen) dat de klant zag toen hij op bestellen drukte. */
  expectedTotalCents: z.number().int().positive(),
  consent: z.enum(["granted", "denied", "unset"]),
  sourceUrl: z.string().max(300).optional(),
  /** Honeypot: moet leeg blijven. */
  website: z.string().max(0).optional(),
  /** Tijd (ms) sinds het formulier zichtbaar werd; botdetectie. */
  elapsedMs: z.number().int().nonnegative(),
});
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;
export type CheckoutRequestInput = z.input<typeof checkoutRequestSchema>;

export interface OrderSummary {
  mode: "demo" | "live";
  /** Echt WooCommerce ordernummer; null in demo. */
  orderNumber: string | null;
  createdAt?: string;
  lines: { name: string; qty: number; lineTotalCents: number }[];
  fulfilment: "pickup" | "delivery";
  shippingCents: number;
  /** Definitief USD ordertotaal (live: het totaal van de WooCommerce order). */
  totalCents: number;
  srd: number;
  eur: number;
  paid?: boolean;
}

export type CheckoutErrorCode = "validation" | "price_changed" | "out_of_stock" | "unavailable" | "rate_limited" | "not_live";

export type CheckoutResponse =
  | { ok: true; mode: "demo"; order: OrderSummary }
  | { ok: true; mode: "live"; order: OrderSummary; redirect: string }
  | { ok: false; code: CheckoutErrorCode; message: string; fields?: Record<string, string>; newTotalCents?: number };

/** Wat de afrekenpagina vooraf nodig heeft: kan er besteld worden en wat kost bezorgen. */
export interface CheckoutInfo {
  demo: boolean;
  open: boolean;
  /** null: bezorgtarief niet bevestigd, bezorgen dan niet aanbieden. */
  deliveryCents: number | null;
}
