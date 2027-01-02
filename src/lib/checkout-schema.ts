// Gedeeld contract tussen de afrekenpagina (client) en de API route (server).
import { z } from "zod";
import { MAX_LINES, MAX_QTY_PER_LINE, RECO } from "./cart";
import type { Rates } from "./money";
import type { Currency } from "./payment";
import { phoneProblem } from "./phone";

const text = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, "Dit is te lang.");
const lineSchema = z.object({
  productId: z.number().int().positive(),
  /** 0 bij een product zonder varianten. */
  variationId: z.number().int().nonnegative(),
  qty: z.number().int().min(1).max(MAX_QTY_PER_LINE),
  /** CartLine.reco. Een rare waarde mag een bestelling nooit tegenhouden. */
  reco: z.string().regex(RECO).optional().catch(undefined),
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
  /** Spaarpunten voor deze bestelling: 0, of het aantal uit maxPoints. expectedTotalCents is dan al na de korting. */
  usePoints: z.number().int().min(0).max(1_000_000).default(0),
  /** Munt waarin de klant wil betalen; het betaalscherm staat dan meteen goed. */
  currency: z.enum(["SRD", "USD", "EUR"]).optional() satisfies z.ZodType<Currency | undefined>,
  consent: z.enum(["granted", "denied", "unset"]),
  sourceUrl: z.string().max(300).optional(),
  /** true: de klant vinkte "Stuur mij aanbiedingen per e-mail" zelf aan. Nooit vooraf aangevinkt. */
  offers: z.boolean().optional(),
  /** CheckoutInfo.startToken, ongewijzigd terug. Zo weet de server zelf hoe lang het formulier open stond. */
  startToken: z.string().max(200).optional(),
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

/**
 * De regels voor spaarpunten zoals we ze uitleggen. Wat een klant echt heeft en kan gebruiken komt altijd van de winkel (PointsOffer);
 * daar staan dezelfde getallen in de module punten van SleepStore Core.
 */
export const PUNTEN = { kosten: 100, waardeCents: 500, wachtDagen: 14 } as const;
/** Een punt per hele dollar aan producten. */
export const spaarpunten = (cents: number): number => Math.floor(Math.max(0, cents) / 100);

/** Wat de klant aan spaarpunten kan gebruiken. cost punten zijn value dollar waard. */
export interface PointsOffer {
  usable: number;
  cost: number;
  value: number;
}
/** Hoogste aantal punten bij dit bedrag aan producten (zonder bezorgen). De korting blijft altijd onder dat bedrag. 0: keuze niet tonen. */
export const maxPoints = (o: PointsOffer, goodsCents: number) =>
  o.cost > 0 && o.value > 0 ? Math.max(0, Math.min(Math.floor(o.usable / o.cost), Math.floor((goodsCents - 1) / (o.value * 100)))) * o.cost : 0;
export const pointsDiscountCents = (o: PointsOffer, points: number) => Math.round((points / o.cost) * o.value * 100);

/**
 * price_changed en points_changed: toon newTotalCents en laat de klant opnieuw op bestellen drukken, nooit vanzelf.
 * already_placed: met dit checkoutId bestaat al een andere bestelling. Toon de link, en maak een nieuw checkoutId voor een nieuwe bestelling.
 */
export type CheckoutErrorCode = "validation" | "price_changed" | "points_changed" | "already_placed" | "out_of_stock" | "unavailable" | "rate_limited" | "not_live";

export type CheckoutResponse =
  | { ok: true; mode: "demo"; order: OrderSummary; redirect: string }
  | { ok: true; mode: "live"; order: OrderSummary; redirect: string }
  | { ok: false; code: CheckoutErrorCode; message: string; fields?: Record<string, string>; newTotalCents?: number; /** Bij price_changed en points_changed: de prijs per stuk van nu, per regel (lineKey). */ prices?: Record<string, number>; usePoints?: number; redirect?: string };

/** Wat de afrekenpagina vooraf nodig heeft: kan er besteld worden en wat kost bezorgen. */
export interface CheckoutInfo {
  demo: boolean;
  /** false: bestellen kan nu niet. Ook als de winkel geen koers geeft of het betaalscherm daar uit staat. */
  open: boolean;
  /** null: bezorgtarief niet bevestigd, bezorgen dan niet aanbieden. */
  deliveryCents: number | null;
  /** Koersen voor de weergave. null: geen betrouwbare koers, toon dan alleen dollars; open is dan false. */
  rates: Rates | null;
  /** Alleen voor een ingelogde klant met genoeg punten; anders null. */
  points: PointsOffer | null;
  /** Stuur dit mee als startToken bij het bestellen. */
  startToken?: string;
}

/** Moet alles in de mand nog binnenkomen, dan is er op zaterdag niets te bezorgen. Eén regel voor het scherm en de server. */
export const alleenOphalen = (nalevering: boolean[]) => nalevering.length > 0 && nalevering.every(Boolean);
export const PREORDER_OPHALEN = "Een pre-order bezorgen we niet: je haalt hem op in de winkel zodra hij binnen is.";
