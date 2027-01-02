// Betaalscherm, betaalbewijs en terughalen. SleepStore Core beslist alles (docs/contracts/betaalbewijs.md): de site rekent niets na.
// Elke fout rond de sleutel geeft hetzelfde antwoord, zodat niemand kan zien of een bestelling bestaat.
import "server-only";
import { z } from "zod";
import { SITE } from "@/config/site";
import { spaarpunten } from "@/lib/checkout-schema";
import { centsToDecimalString, formatEur, formatSrd, formatUsd, parseUsdToCents } from "@/lib/money";
import {
  DEMO_PAYMENTS,
  PROOF_MAX_BYTES,
  PROOF_TOO_LARGE,
  isCurrency,
  type CustomerPaymentView,
  type DemoPayment,
  type PayerPage,
  type PayerPaymentView,
  type PaymentAccess,
  type PaymentPage,
  type PaymentProof,
  type Transfer,
} from "@/lib/payment";
import { core, CoreError, type CoreSession } from "./core";
import { demoCode, demoKey } from "./demo-core";
import { coreConfigured, getEnv } from "./env";
import { metLinkrem } from "./linkrem";
import { readSession } from "./session";

const UPLOAD_TIMEOUT_MS = 25_000;
const notFound = () => new CoreError("ssc_not_found", "We kunnen deze bestelling niet tonen.", 404);

const orderId = z.coerce.string().regex(/^[1-9]\d{0,11}$/).transform(Number);
/** order met key (de klant) of met code (iemand anders die betaalt), nooit allebei. */
export const accessSchema = z.union([
  z.strictObject({ order: orderId, key: z.string().regex(/^wc_order_[A-Za-z0-9]{4,40}$/) }),
  z.strictObject({ order: orderId, code: z.string().regex(/^[0-9a-f]{24}$/) }),
]);

// Wat Core stuurt. Een vorm die niet klopt telt als storing: liever geen scherm dan een verkeerd bedrag.
const usd = z.string().transform((v, ctx) => {
  const cents = parseUsdToCents(v);
  if (cents === null) ctx.addIssue({ code: "custom", message: "bedrag" });
  return cents ?? 0;
});
const proofSchema = z.object({
  id: z.number().int().positive(),
  at: z.iso.datetime({ offset: true }),
  status: z.enum(["new", "ok", "rejected"]),
  mine: z.boolean(),
  pdf: z.boolean(),
  reason: z.enum(["unreadable", "amount", "missing"]).optional().catch(undefined),
});
const shared = {
  state: z.enum(["open", "soldout", "paid", "cancelled"]),
  number: z.string().min(1),
  amounts: z.object({ usd, srd: z.number().int().positive().nullable(), eur: z.number().int().positive().nullable() }),
  proofs: z.array(proofSchema),
  canUpload: z.boolean(),
  whatsapp: z.object({ number: z.string().regex(/^\d{8,15}$/).nullable().catch(null), text: z.string().max(500) }).nullable(),
};
// Een gewoon object laat onbekende velden weg. Zo kan een naam of product nooit bij een betaler terechtkomen, ook niet na een fout in Core.
const payerSchema = z.object({ payer: z.literal(true), ...shared });
const customerSchema = z.object({
  payer: z.literal(false),
  ...shared,
  createdAt: z.iso.datetime({ offset: true }).nullable(),
  fulfilment: z.enum(["pickup", "delivery"]),
  lines: z.array(z.object({ name: z.string(), qty: z.number(), total: usd, productId: z.number().int().positive().optional(), variationId: z.number().int().nonnegative().optional() })),
  shipping: usd,
  payerCode: z.string().regex(/^[0-9a-f]{24}$/).nullable(),
  soldOut: z.array(z.string()),
  restore: z.object({ can: z.boolean(), until: z.iso.date() }).nullable(),
  restoring: z.boolean(),
  // Nieuw in versie 2 van het contract. Een oudere Core stuurt ze niet, en een rare waarde mag het betaalscherm niet dichtgooien.
  points: z.object({ used: z.number().int().positive(), discount: usd }).nullish().catch(null),
  account: z.boolean().optional().catch(undefined),
  currency: z.enum(["SRD", "USD", "EUR"]).nullish().catch(null),
});

function transferFor(number: string, a: { usd: number; srd: number | null; eur: number | null }): Transfer {
  const { name: bank, beneficiary, accounts } = SITE.bank;
  const options: Transfer["options"] = [];
  if (a.srd !== null) options.push({ currency: "SRD", account: accounts.SRD, label: formatSrd(a.srd), copy: String(a.srd) });
  options.push({ currency: "USD", account: accounts.USD, label: formatUsd(a.usd), copy: a.usd % 100 ? centsToDecimalString(a.usd) : String(a.usd / 100) });
  if (a.eur !== null) options.push({ currency: "EUR", account: accounts.EUR, label: formatEur(a.eur), copy: String(a.eur) });
  return { bank, beneficiary, description: `Bestelling ${number}`, options };
}

function common(d: z.output<typeof payerSchema> | z.output<typeof customerSchema>) {
  return {
    mode: getEnv().demoMode ? ("demo" as const) : ("live" as const),
    state: d.state,
    number: d.number,
    amounts: { usdCents: d.amounts.usd, srd: d.amounts.srd, eur: d.amounts.eur },
    proofs: d.proofs,
    canUpload: d.canUpload,
    whatsappUrl: d.whatsapp && `https://wa.me/${d.whatsapp.number ?? SITE.whatsapp.number}?text=${encodeURIComponent(d.whatsapp.text)}`,
    // De bankgegevens staan er alleen bij "open": dan mag er betaald worden.
    transfer: d.state === "open" ? transferFor(d.number, d.amounts) : null,
  };
}

const broken = () => new CoreError("network", "We konden de winkel nu niet bereiken. Probeer het zo opnieuw.", 503);

function customerView(order: number, raw: unknown): CustomerPaymentView {
  const r = customerSchema.safeParse(raw);
  if (!r.success) throw broken();
  const d = r.data;
  return {
    payer: false,
    ...common(d),
    createdAt: d.createdAt,
    fulfilment: d.fulfilment,
    lines: d.lines.map(({ total, ...l }) => ({ ...l, totalCents: total })),
    shippingCents: d.shipping,
    payerPath: d.payerCode && `/betalen/${order}?code=${d.payerCode}`,
    soldOut: d.soldOut,
    restore: d.restore,
    restoring: d.restoring,
    points: spaarpunten(d.lines.reduce((s, l) => s + l.total, 0)),
    spent: d.points ? { used: d.points.used, discountCents: d.points.discount } : null,
    ...(d.account === undefined ? {} : { account: d.account }),
    chosenCurrency: d.currency ?? null,
  };
}

/** Alles met een sleutel of betaalcode gaat hierlangs, dus hier remmen we foute links af. */
const post = <T>(path: "/payment/view" | "/payment/proof" | "/payment/proof/remove" | "/payment/restore", body: PaymentAccess & Record<string, unknown>, timeoutMs?: number) => {
  // Zonder sleutels is er niets te tonen; geen verzoek naar een leeg adres.
  if (!coreConfigured()) throw broken();
  return metLinkrem(body.order, () => core<T>("POST", path, { body, timeoutMs }));
};

/** Vraagt de toestand op. Gooit CoreError: ssc_not_found (verkeerde of verlopen link) of network (storing). */
export function getPaymentView(access: { order: number; key: string }): Promise<CustomerPaymentView>;
export function getPaymentView(access: { order: number; code: string }): Promise<PayerPaymentView>;
export async function getPaymentView(access: PaymentAccess): Promise<CustomerPaymentView | PayerPaymentView> {
  const a = accessSchema.safeParse(access);
  if (!a.success) throw notFound();
  const raw = await post<unknown>("/payment/view", a.data);
  if ("key" in a.data) return customerView(a.data.order, raw);
  const r = payerSchema.safeParse(raw);
  if (!r.success) throw broken();
  return { payer: true, ...common(r.data) };
}

type Query = Record<string, string | string[] | undefined>;
const one = (q: Query, k: string) => (typeof q[k] === "string" ? (q[k] as string) : "");
/** Alleen in de demo: ?demo=bewijs kiest de toestand. Zonder geldige waarde telt de sleutel, anders "open". */
const demoChoice = (q: Query): DemoPayment | null => (getEnv().demoMode ? (DEMO_PAYMENTS.find((s) => s === one(q, "demo")) ?? null) : null);
const problem = (e: unknown): { status: "not_found" | "unavailable" } => {
  if (e instanceof CoreError) return { status: e.status === 404 ? "not_found" : "unavailable" };
  throw e;
};

/** Voor /bestelling/[id]?key=...: geef params.id en searchParams door. */
export async function getPaymentPage(id: string, query: Query): Promise<PaymentPage> {
  const demo = demoChoice(query) ?? (getEnv().demoMode && !one(query, "key") ? "open" : null);
  try {
    const access = { order: Number(id), key: demo ? demoKey(demo) : one(query, "key") };
    const view = await getPaymentView(access);
    const currency = one(query, "munt");
    // Kwam de klant later terug zonder ?munt=, dan telt wat hij bij het bestellen koos.
    return { status: "ok", view, access, currency: isCurrency(currency) ? currency : (view.chosenCurrency ?? null), signedIn: (await readSession()) !== null };
  } catch (e) {
    return problem(e);
  }
}

/** Voor /betalen/[id]?code=...: geef params.id en searchParams door. */
export async function getPayerPage(id: string, query: Query): Promise<PayerPage> {
  const demo = demoChoice(query) ?? (getEnv().demoMode && !one(query, "code") ? "open" : null);
  try {
    const access = { order: Number(id), code: demo ? demoCode(demo) : one(query, "code") };
    return { status: "ok", view: await getPaymentView(access), access };
  } catch (e) {
    return problem(e);
  }
}

/** Kijkt naar de inhoud, nooit naar de naam of het opgegeven type. Core controleert het bestand daarna nog eens en maakt het schoon. */
export function proofKind(b: Uint8Array): "jpg" | "png" | "webp" | "heic" | "pdf" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (ascii(0, 8) === "\x89PNG\r\n\x1a\n") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(4, 8) === "ftyp" && /^(heic|heix|heim|heis|hevc|hevx|mif1|msf1)$/.test(ascii(8, 12))) return "heic";
  return ascii(0, 1024).includes("%PDF-") ? "pdf" : null;
}

const tokenSchema = z.string().min(1).max(200);
/** token: van het uploaden, uit sessionStorage. Zonder token kan alleen een ingelogde klant zijn eigen bewijs vervangen of weghalen. */
export const ownProofSchema = z.object({ proof: z.coerce.number().int().positive(), token: tokenSchema.optional() });

// Alleen meesturen als het nodig is: Core weigert een verzoek met een verlopen sessie, ook als de sleutel zelf goed is.
const signedIn = async (access: PaymentAccess, token: string | undefined): Promise<{ customer?: number; v?: number }> => {
  const s: CoreSession | null = token || !("key" in access) ? null : await readSession();
  return s ? { customer: s.customerId, v: s.sessionVersion } : {};
};

export async function uploadProof(access: PaymentAccess, file: Uint8Array, replace?: z.infer<typeof ownProofSchema>): Promise<{ proof: PaymentProof; token: string; restored: boolean }> {
  if (file.byteLength > PROOF_MAX_BYTES) throw new CoreError("ssc_proof_size", PROOF_TOO_LARGE, 413);
  if (!proofKind(file)) throw new CoreError("ssc_proof_type", "Dit soort bestand kunnen we niet gebruiken. Stuur een foto, schermafbeelding of pdf.", 415);
  const raw = await post<unknown>(
    "/payment/proof",
    {
      ...access,
      file: Buffer.from(file).toString("base64"),
      ...(replace ? { replace: { id: replace.proof, token: replace.token ?? "" }, ...(await signedIn(access, replace.token)) } : {}),
    },
    UPLOAD_TIMEOUT_MS,
  );
  const r = z.object({ proof: proofSchema, token: tokenSchema, restored: z.boolean() }).safeParse(raw);
  if (!r.success) throw broken();
  return r.data;
}

export async function removeProof(access: PaymentAccess, own: z.infer<typeof ownProofSchema>): Promise<void> {
  await post("/payment/proof/remove", { ...access, proof: own.proof, token: own.token ?? "", ...(await signedIn(access, own.token)) });
}

/** Een vervallen bestelling terughalen. Alleen de klant zelf, nooit met de betaallink. */
export async function restoreOrder(access: { order: number; key: string }): Promise<CustomerPaymentView> {
  return customerView(access.order, await post<unknown>("/payment/restore", access));
}
