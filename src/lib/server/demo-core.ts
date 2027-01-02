// SleepStore Core voor de demo: dezelfde antwoorden in dezelfde vorm, zonder winkel, zonder klanten en zonder geheugen.
// Zo lopen de schermen in de demo door precies dezelfde code als op de echte site. core() is de enige die dit aanroept.
import { DEMO_PAYMENTS, type DemoPayment } from "@/lib/payment";
import { RATES, allCurrencies } from "@/lib/money";
import { CoreError } from "./core-error";

interface Call {
  query?: Record<string, string | number>;
  body?: unknown;
}

const DAY = 86_400;
const now = () => Math.floor(Date.now() / 1000);
const iso = (s: number) => new Date(s * 1000).toISOString();
const ymd = (s: number) => iso(s - 3 * 3600).slice(0, 10);
const off = () => new CoreError("ssc_off", "Dit werkt niet in de demo.", 503);
const notFound = () => new CoreError("ssc_not_found", "We kunnen deze bestelling niet tonen.", 404);

// Het betaalscherm. Sleutel en betaalcode dragen de toestand: wc_order_demobewijs, 000000000000000000000002.
export const demoKey = (state: DemoPayment) => `wc_order_demo${state}`;
export const demoCode = (state: DemoPayment) => String(DEMO_PAYMENTS.indexOf(state)).padStart(24, "0");

function demoState(b: { key?: unknown; code?: unknown }): DemoPayment {
  const state = typeof b.key === "string" ? DEMO_PAYMENTS.find((s) => demoKey(s) === b.key) : DEMO_PAYMENTS.find((s) => demoCode(s) === b.code);
  if (!state || state === "nietgevonden") throw notFound();
  if (state === "storing") throw new CoreError("network", "We konden de winkel nu niet bereiken. Probeer het zo opnieuw.", 503);
  return state;
}

const PILLOW = "Hotel Verenkussen, 2 kussens";
const LINES = [
  { name: "Jersey Hoeslaken Wit, 160/180 × 200 cm", qty: 1, total: "25.00", productId: 7431, variationId: 7434 },
  { name: PILLOW, qty: 1, total: "96.00", productId: 23160, variationId: 23193 },
];

function view(state: DemoPayment, payer: boolean) {
  const t = now();
  const proof = (status: string, extra: object = {}) => ({ id: 7, at: iso(t - 3600), status, mine: true, pdf: false, ...extra });
  const proofs: Partial<Record<DemoPayment, object[]>> = {
    bewijs: [proof("new")],
    bewijsander: payer ? [] : [proof("new", { mine: false, pdf: true })],
    gecontroleerd: [proof("ok")],
    afgekeurd: [proof("rejected", { reason: "amount" })],
    onleesbaar: [proof("rejected", { reason: "unreadable" })],
    nietontvangen: [proof("rejected", { reason: "missing" })],
    vol: [1, 2, 3, 4, 5].map((id) => proof("new", { id, at: iso(t - 3600 * id), pdf: id === 2 })),
  };
  const coreState = state === "betaald" ? "paid" : state === "uitverkocht" ? "soldout" : state.startsWith("vervallen") ? "cancelled" : "open";
  const sent = ["bewijs", "bewijsander", "gecontroleerd", "vol"].includes(state);
  const delivery = state === "bezorgen";
  const { srd, eur } = allCurrencies(delivery ? 13_100 : 12_100, RATES);
  const shared = {
    state: coreState,
    payer,
    number: "DEMO",
    amounts: { usd: delivery ? "131.00" : "121.00", srd, eur },
    proofs: proofs[state] ?? [],
    canUpload: coreState !== "paid" && state !== "vol",
    whatsapp: coreState !== "paid" && !sent ? { number: null, text: "[DEMO, geen echte bestelling] Dit is een testbericht vanaf de demo van de nieuwe website." } : null,
  };
  if (payer) return shared;
  return {
    ...shared,
    createdAt: iso(t - (coreState === "cancelled" ? 8 * DAY : 2 * 3600)),
    fulfilment: delivery ? "delivery" : "pickup",
    lines: LINES,
    shipping: delivery ? "10.00" : "0.00",
    payerCode: coreState === "open" && !sent ? demoCode(state) : null,
    soldOut: state === "uitverkocht" || state === "vervallenuitverkocht" ? [PILLOW] : [],
    restore: state === "vervallen" ? { can: true, until: ymd(t + 6 * DAY) } : state === "vervallenuitverkocht" ? { can: false, until: ymd(t + 6 * DAY) } : null,
    restoring: state === "teruggehaald",
    points: null,
    account: true,
    currency: null,
  };
}

/** Voorbeeldfactuur: een pdf met één zin, zodat de knop in de demo iets doet. Duidelijk geen echte factuur. */
function examplePdf(number: string): string {
  const text = `BT /F1 20 Tf 60 760 Td (Voorbeeldfactuur ${number}) Tj 0 -32 Td /F1 12 Tf (Dit is de demo van SleepStore. Dit is geen echte factuur.) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const at = objects.map((o, i) => {
    const start = pdf.length;
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
    return `${String(start).padStart(10, "0")} 00000 n \n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${at.join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, "latin1").toString("base64");
}

// Mijn account. Elke code van 6 cijfers is goed, behalve 000000. Een nummer of adres met "nieuw" erin heeft nog geen account,
// met "bewijs" vraagt om extra bewijs.
const omgerekend = (total: string) => {
  const { srd, eur } = allCurrencies(Number(total) * 100, RATES);
  return { srd, eur };
};
const points = () => ({ total: 420, available: 320, pending: 100, nextAt: now() + 9 * DAY, expiresAt: now() + 300 * DAY, cost: 100, value: 5, usable: 400 });
const coupon = (code: string, status: string) => ({ code, amount: 5, used: status === "used", usedAt: status === "used" ? now() - 3 * DAY : 0, expires: now() + (status === "expired" ? -30 : 250) * DAY, status });
const DEMO_KEYS: Record<string, string> = { "on-hold": demoKey("open"), cancelled: demoKey("vervallen") };
const order = (id: number, status: string, days: number, total: string, extra: object = {}, lines = LINES) => ({
  orderKey: DEMO_KEYS[status] ?? demoKey("betaald"), shippingTotal: "0", discount: "0", restore: null, amounts: omgerekend(total),
  id, number: `DEMO ${id}`, status, date: iso(now() - days * DAY), total, currency: "USD", paid: status === "completed" || status === "processing", source: "sleepstore_next", items: lines.length,
  fulfilment: "pickup", lines, pointsUsed: 0, proofs: [],
  hasInvoice: status === "completed", ...extra,
});
const orders = () => [
  order(5, "on-hold", 0, "121.00"),
  order(4, "processing", 3, "116.00", { discount: "5", pointsUsed: 100 }, LINES.map((l, i) => (i ? { ...l, total: "91.00" } : l))),
  order(6, "cancelled", 8, "121.00", { restore: { can: true, until: ymd(now() + 6 * DAY) } }),
  // De winkel en de oude site leggen geen koers vast.
  order(3, "completed", 40, "96.00", { source: "kassa", amounts: null }, LINES.slice(1)),
  order(2, "completed", 90, "121.00"),
  order(1, "cancelled", 120, "25.00", {}, LINES.slice(0, 1)),
];
const person = {
  id: 1, firstName: "Demo", lastName: "Klant", email: "demo@example.com", phone: "+597 000 0000", verifiedPhone: "+597 000 0000", emailVerified: true,
  waMarketing: false, mailMarketing: true, address: { street: "Voorbeeldstraat 1", district: "" },
};
const started = (kind: string) => ({ token: `demo-${kind}`, expiresIn: 600, resendIn: 60 });
const session = { status: "session", customerId: 1, sessionVersion: 1 };

export function demoCore(method: string, path: string, { body }: Call = {}): unknown {
  const b = (body ?? {}) as Record<string, unknown>;
  const order = /^\/me\/orders\/(\d+)$/.exec(path);
  if (method === "GET" && order) {
    const o = orders().find((x) => x.id === Number(order[1]));
    if (!o) throw new CoreError("ssc_not_found", "Deze bestelling bestaat niet.", 404);
    return o;
  }
  const invoice = /^\/me\/orders\/(\d+)\/invoice$/.exec(path);
  if (method === "GET" && invoice) {
    const o = orders().find((x) => x.id === Number(invoice[1]) && x.hasInvoice);
    if (!o) throw new CoreError("ssc_no_pdf", "Er is nog geen factuur.", 404);
    return { filename: `voorbeeldfactuur-${o.id}.pdf`, pdf: examplePdf(o.number) };
  }
  switch (`${method} ${path}`) {
    case "GET /health":
      return { version: "demo", live: false, modules: ["koersen", "betaalbewijs", "onbetaald", "punten", "recensies", "voorraadlabels"] };
    case "GET /rates":
      return { srd: RATES.srdPerUsd, eur: RATES.eurPerUsd };
    case "POST /payment/view":
      return view(demoState(b), b.code !== undefined);
    case "POST /payment/proof": {
      const state = demoState(b);
      if (state === "betaald") throw new CoreError("ssc_proof_closed", "Deze bestelling is al betaald.", 409);
      if (state === "vol") throw new CoreError("ssc_proof_max", "Er hangen al 5 bewijzen bij deze bestelling. Stuur ons een bericht via WhatsApp.", 409);
      return { proof: { id: 8, at: iso(now()), status: "new", mine: true, pdf: String(b.file).startsWith("JVBERi") }, token: "demo", restored: state === "teruggehaald" };
    }
    case "POST /payment/proof/remove":
      demoState(b);
      return { ok: true };
    case "POST /payment/restore":
      if (demoState(b) === "vervallen") return view("teruggehaald", false);
      throw new CoreError("ssc_restore_soldout", "Niet alles is nog op voorraad.", 409, { soldOut: [PILLOW] });
    case "GET /auth/methods":
      return { wa: true, countries: ["597", "31"] };
    case "POST /auth/start":
      return started(/nieuw/.test(String(b.target)) ? "name" : /bewijs/.test(String(b.target)) ? "proof" : "session");
    case "POST /auth/verify":
      if (!/^\d{6}$/.test(String(b.code)) || b.code === "000000") throw new CoreError("ssc_code", "Deze code klopt niet.", 401);
      return b.token === "demo-name" ? { status: "name" } : b.token === "demo-proof" ? { status: "proof" } : session;
    case "POST /auth/order":
    case "POST /auth/complete":
    case "POST /auth/login":
    case "POST /register":
      return session;
    case "POST /me/phone/start":
      return { new: started("phone"), old: started("old") };
    case "POST /me/email/start":
      return started("email");
    case "POST /me/phone/confirm":
    case "POST /me/email/confirm":
      return session;
    case "GET /me":
      return person;
    case "POST /me":
      return { ...person, ...b };
    case "GET /me/orders":
      return orders();
    case "GET /me/points":
      return {
        ...points(),
        coupons: [coupon("SS-DEMO-OPEN", "open"), coupon("SS-DEMO-USED", "used"), coupon("SS-DEMO-LATE", "expired")],
        history: [
          { type: "spent", points: -100, order: "DEMO 4", date: now() - 3 * DAY, availableAt: 0 },
          { type: "earned", points: 100, order: "DEMO 4", date: now() - 3 * DAY, availableAt: now() + 9 * DAY },
          { type: "earned", points: 121, order: "DEMO 2", date: now() - 90 * DAY, availableAt: now() - 76 * DAY },
        ],
      };
    case "POST /me/points/redeem":
      return { ...points(), total: 320, available: 220, usable: 300, ...coupon("SS-DEMO-NEW", "open") };
    case "POST /auth/logout-all":
    case "POST /auth/reset":
    case "POST /stock-alert":
    case "POST /search-log":
    case "POST /reco-log":
      return { ok: true };
    default:
      throw off();
  }
}
