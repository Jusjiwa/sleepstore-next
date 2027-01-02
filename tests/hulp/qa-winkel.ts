// Een hele nagebootste winkel voor de QA tests: WooCommerce (producten, voorraad, bezorgtarief, bestellingen) en SleepStore Core
// (koers, inloggen, punten, betaalscherm, betaalbewijs). Hiermee draait de gebouwde site BUITEN de demo zonder dat er iets naar een
// echte winkel gaat. Alles wat hier staat is verzonnen, behalve de catalogus: die komt uit de momentopname in src/data.
// De tests sturen de winkel via een tweede, gewone poort: POST /zet, POST /bestelling, GET /staat, POST /nul. Zie tests/e2e/qa-winkel.spec.ts.
import { execFileSync } from "node:child_process";
import { createHmac, createHash } from "node:crypto";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer as http, type IncomingMessage, type ServerResponse } from "node:http";
import { createServer as https } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const QA_GEHEIM = "alleen-voor-deze-qa-test-geen-echt-geheim-0000";
type Los = Record<string, unknown>;
interface Regel { productId: number; variationId: number; qty: number; name: string; cents: number; reco?: string }
export interface Bestelling {
  id: number; status: string; key: string; code: string; total: number; shipping: number; fulfilment: string; currency: string | null; checkoutId: string; expected: string;
  customerId: number; lines: Regel[]; used: number; createdAt: number; proofs: { id: number; at: string; status: string; reason?: string; van: "klant" | "betaler"; token: string; pdf: boolean; hash: string }[];
  /** "betaallink verlopen": 30 dagen voorbij. */ weg?: boolean; soldOut?: string[]; restore?: { can: boolean; until: string } | null; restoring?: boolean; meta: Record<string, string>; billing: Los;
}
interface Klant { id: number; voornaam: string; achternaam: string; nummer: string; email: string; versie: number; punten: number; onderweg: number; codes: Los[]; historie: Los[] }
const DAG = 86_400;
const nu = () => Math.floor(Date.now() / 1000);
const iso = (s = nu()) => new Date(s * 1000).toISOString();

const beginKlanten = (): Klant[] => [
  { id: 11, voornaam: "Anna", achternaam: "Annaklant", nummer: "+597 8000011", email: "anna@voorbeeld.test", versie: 1, punten: 247, onderweg: 89, codes: [], historie: [] },
  { id: 22, voornaam: "Bert", achternaam: "Bertklant", nummer: "+597 8000022", email: "bert@voorbeeld.test", versie: 1, punten: 0, onderweg: 0, codes: [], historie: [] },
];
const begin = () => ({
  /** Alles geeft 500, zoals wanneer WordPress plat ligt. */
  plat: false,
  /** Alleen Core geeft 500. */
  corePlat: false,
  koers: { srd: 39, eur: 0.92 } as { srd: number; eur: number } | null,
  /** Routes van Core die ontbreken, bijvoorbeeld "POST /payment/view". */
  uit: [] as string[],
  /** Onderdelen van Core die aan staan; zonder deze drie blijft bestellen dicht (src/lib/server/winkelmodules.ts). */
  modules: ["koersen", "betaalbewijs", "onbetaald"],
  /** Per variatie (of product zonder variaties): wat afwijkt van de momentopname. */
  artikel: {} as Record<string, Los>,
  /** Dollarcenten, of null: bezorgen staat uit. */
  bezorg: 1000 as number | null,
  /** Maakt de bestelling wel, maar antwoordt niet (verbroken verbinding). Telt af. */
  verliesBestelling: 0,
  /** Milliseconden wachten voor een bestelling klaar is. */
  traagBestellen: 0,
  /** Elke upload geeft deze fout. */
  uploadFout: null as null | { status: number; code: string; message: string },
  /** Foute codes per token. */
  mis: {} as Record<string, number>,
  /** Hoe vaak een code is gestuurd. */
  gestuurd: 0,
  seintjes: [] as Los[],
  aankopen: [] as Los[],
  inwissel: {} as Record<string, Los>,
  klanten: beginKlanten(),
  bestellingen: [] as Bestelling[],
  verzoeken: [] as string[],
});
export type Staat = ReturnType<typeof begin>;

const ROUTES = [
  "POST /auth/login", "POST /auth/logout-all", "GET /auth/methods", "POST /auth/start", "POST /auth/verify", "POST /auth/order", "POST /auth/complete", "GET /me", "POST /me", "GET /me/orders", "GET /me/orders/:id",
  "GET /me/orders/:id/invoice", "POST /me/phone/start", "POST /me/phone/confirm", "POST /me/email/start", "POST /me/email/confirm", "POST /checkout/resolve", "POST /payment/view", "POST /payment/proof",
  "POST /payment/proof/remove", "GET /me/proofs/:id", "GET /health", "GET /rates", "GET /reviews", "GET /stock", "POST /stock-alert", "POST /search-log", "GET /me/points", "POST /me/points/redeem", "POST /payment/restore", "POST /reco-log",
];

interface SnapVar { id: number; attributes: Record<string, string>; priceCents: number; regularPriceCents: number; stockStatus: string; stockLeft?: number; image: string | null }
interface SnapProd { id: number; slug: string; name: string; type: string; priceCents: number; stockStatus: string; images: { src: string; alt: string }[]; shortDescription: string; totalSales: number; variations: SnapVar[]; specs: [string, string][]; wooCategories: string[] }

export async function startQaWinkel(poort: number, stuurpoort: number) {
  const snapshot = JSON.parse(readFileSync(new URL("../../src/data/catalog-snapshot.json", import.meta.url), "utf8")) as { products: SnapProd[] };
  const map = mkdtempSync(join(tmpdir(), "qa-winkel-"));
  const [key, cert] = [join(map, "key.pem"), join(map, "cert.pem")];
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], { stdio: "ignore" });
  let s = begin();
  let volgend = 9001;
  const dollars = (c: number) => (c / 100).toFixed(2);

  const fout = (status: number, code: string, message: string, data: Los = {}) => [status, { code, message, data: { status, ...data } }] as const;
  const variant = (v: SnapVar, p: SnapProd) => {
    const a = s.artikel[v.id] ?? {};
    return {
      id: v.id, parent_id: p.id, status: "publish", purchasable: true, price: dollars(v.priceCents), regular_price: dollars(v.regularPriceCents), stock_status: v.stockStatus,
      manage_stock: v.stockLeft !== undefined, stock_quantity: v.stockLeft ?? null, low_stock_amount: null, backorders_allowed: v.stockStatus === "onbackorder",
      attributes: Object.entries(v.attributes).map(([name, option]) => ({ name, option })), image: v.image ? { src: v.image } : null, ...a,
    };
  };
  const product = (p: SnapProd) => ({
    id: p.id, slug: p.slug, name: p.name, type: p.type, status: "publish", purchasable: true, price: dollars(p.priceCents), regular_price: dollars(p.priceCents), stock_status: p.stockStatus, manage_stock: false, stock_quantity: null,
    backorders_allowed: false, images: p.images, short_description: p.shortDescription, description: "", total_sales: p.totalSales, variations: p.variations.map((v) => v.id),
    attributes: p.specs.map(([name, w]) => ({ name, options: [w], variation: false, visible: true })), categories: p.wooCategories.map((slug) => ({ slug })), ...(p.variations.length ? {} : (s.artikel[p.id] ?? {})),
  });
  const zoekVariant = (id: number) => { for (const p of snapshot.products) for (const v of p.variations) if (v.id === id) return { p, v }; return null; };
  const naam = (productId: number, variationId: number) => {
    const p = snapshot.products.find((x) => x.id === productId)!;
    const v = p.variations.find((x) => x.id === variationId);
    return v ? `${p.name} - ${Object.values(v.attributes).join(", ")}` : p.name;
  };
  const wooOrder = (o: Bestelling) => ({
    id: o.id, number: String(o.id), order_key: o.key, status: o.status, date_created_gmt: iso(o.createdAt).slice(0, 19), currency: "USD", total: dollars(o.total), shipping_total: dollars(o.shipping), shipping_tax: "0.00", date_paid_gmt: null,
    billing: o.billing, line_items: o.lines.map((l) => ({ product_id: l.productId, variation_id: l.variationId, quantity: l.qty, name: l.name, price: l.cents / 100, total: dollars(l.cents * l.qty), total_tax: "0.00" })),
    meta_data: Object.entries(o.meta).map(([k, value]) => ({ key: k, value })), coupon_lines: o.used ? [{ code: "spaarpunten" }] : [],
  });

  function woo(methode: string, url: URL, b: Los): readonly [number, unknown] | "verlies" {
    const pad = url.pathname.replace("/wp-json/wc/v3", "");
    const ids = (url.searchParams.get("include") ?? "").split(",").map(Number);
    if (pad === "/products") return [200, snapshot.products.filter((p) => ids.includes(p.id)).map(product)];
    if (pad === "/variations") return [200, snapshot.products.flatMap((p) => p.variations.filter((v) => ids.includes(v.id)).map((v) => variant(v, p)))];
    let m = /^\/products\/(\d+)\/variations\/(\d+)$/.exec(pad);
    if (m) { const g = zoekVariant(Number(m[2])); return g ? [200, variant(g.v, g.p)] : [404, {}]; }
    m = /^\/products\/(\d+)$/.exec(pad);
    if (m) { const p = snapshot.products.find((x) => x.id === Number(m![1])); return p ? [200, product(p)] : [404, {}]; }
    if (pad.startsWith("/shipping/zones/")) return [200, { instance_id: 2, title: "Bezorgen in Paramaribo", method_id: "flat_rate", enabled: s.bezorg !== null, settings: { cost: { value: dollars(s.bezorg ?? 0) }, tax_status: { value: "none" } } }];
    if (pad.startsWith("/settings/general/")) return [200, { value: pad.endsWith("decimals") ? "2" : "no" }];
    if (pad === "/taxes") return [200, []];
    if (pad === "/orders" && methode === "POST") {
      const meta = Object.fromEntries((b.meta_data as { key: string; value: string }[]).map((x) => [x.key, String(x.value)]));
      if (s.bestellingen.some((o) => o.checkoutId === meta._ssh_checkout_id)) return fout(409, "ssc_duplicate", "Bestaat al.");
      const lines: Regel[] = (b.line_items as { product_id: number; variation_id?: number; quantity: number; meta_data?: { value: string }[] }[]).map((l) => {
        const g = l.variation_id ? zoekVariant(l.variation_id) : null;
        const p = snapshot.products.find((x) => x.id === l.product_id)!;
        const prijs = Number((g ? variant(g.v, g.p) : product(p)).price) * 100;
        return { productId: l.product_id, variationId: l.variation_id ?? 0, qty: l.quantity, name: naam(l.product_id, l.variation_id ?? 0), cents: Math.round(prijs), ...(l.meta_data ? { reco: l.meta_data[0].value } : {}) };
      });
      const shipping = Math.round(Number((b.shipping_lines as { total: string }[])[0].total) * 100);
      const k = s.klanten.find((x) => x.id === b.customer_id);
      const used = Number(meta._ssc_points_use ?? 0);
      if (used) {
        if (!k || k.punten < used) return fout(409, "ssc_points", "Saldo is lager.", { usable: k ? Math.floor(k.punten / 100) * 100 : 0 });
        k.punten -= used;
      }
      const id = volgend++;
      const o: Bestelling = {
        id, status: "pending", key: `wc_order_qa${createHash("sha256").update(`k${id}`).digest("hex").slice(0, 16)}`, code: createHash("sha256").update(`c${id}`).digest("hex").slice(0, 24),
        total: lines.reduce((n, l) => n + l.cents * l.qty, 0) + shipping - (used / 100) * 500, shipping, fulfilment: meta._ssh_fulfilment, currency: meta._ssh_currency ?? null, checkoutId: meta._ssh_checkout_id, expected: meta._ssh_expected_total_usd,
        customerId: k?.id ?? 0, lines, used, createdAt: nu(), proofs: [], meta, billing: b.billing as Los,
      };
      s.bestellingen.push(o);
      if (s.verliesBestelling > 0) { s.verliesBestelling--; return "verlies"; }
      return [201, wooOrder(o)];
    }
    m = /^\/orders\/(\d+)$/.exec(pad);
    if (m) {
      const o = s.bestellingen.find((x) => x.id === Number(m![1]));
      if (!o) return [404, {}];
      if (methode === "PUT" && b.status) o.status = String(b.status);
      return [200, wooOrder(o)];
    }
    return [404, { code: "rest_no_route" }];
  }

  const toestand = (o: Bestelling) => (["processing", "completed"].includes(o.status) ? "paid" : o.status === "cancelled" && !o.restoring ? "cancelled" : o.soldOut?.length && !o.proofs.some((p) => p.status !== "rejected") ? "soldout" : "open");
  function scherm(o: Bestelling, betaler: boolean) {
    const state = toestand(o);
    const goed = o.proofs.some((p) => p.status !== "rejected");
    const r = s.koers;
    const zicht = state === "paid" ? [] : o.proofs.filter((p) => !betaler || p.van === "betaler").map((p) => ({ id: p.id, at: p.at, status: p.status, pdf: p.pdf, mine: p.van === (betaler ? "betaler" : "klant"), ...(p.reason ? { reason: p.reason } : {}) }));
    const deel = {
      state, payer: betaler, number: String(o.id), amounts: { usd: dollars(o.total), srd: r ? Math.round((o.total * r.srd) / 100) : null, eur: r ? Math.round((o.total * r.eur) / 100) : null }, proofs: zicht,
      canUpload: state !== "paid" && o.proofs.filter((p) => p.van === (betaler ? "betaler" : "klant") && p.status !== "rejected").length < 5,
      whatsapp: state === "paid" || (goed && !betaler) ? null : { number: null, text: `Hier is mijn betaalbewijs voor bestelling #${o.id}, code K7QM.` },
    };
    if (betaler) return deel;
    const korting = (o.used / 100) * 500;
    const som = o.lines.reduce((n, l) => n + l.cents * l.qty, 0);
    return {
      ...deel, createdAt: iso(o.createdAt), fulfilment: o.fulfilment, lines: o.lines.map((l) => ({ name: l.name, qty: l.qty, total: dollars(Math.round(l.cents * l.qty * (1 - korting / som))), productId: l.productId, variationId: l.variationId })),
      shipping: dollars(o.shipping), points: o.used ? { used: o.used, discount: dollars(korting) } : null, account: o.customerId > 0, currency: o.currency, payerCode: goed || state !== "open" ? null : o.code, soldOut: o.soldOut ?? [],
      restore: state === "cancelled" ? (o.restore ?? null) : null, restoring: !!o.restoring,
    };
  }
  const ik = (k: Klant) => ({ id: k.id, firstName: k.voornaam, lastName: k.achternaam, email: k.email, phone: k.nummer, verifiedPhone: k.nummer, emailVerified: !!k.email, waMarketing: false, mailMarketing: false, address: { street: "", district: "" } });
  const saldo = (k: Klant) => ({ total: k.punten + k.onderweg, available: k.punten, pending: k.onderweg, nextAt: nu() + 5 * DAG, expiresAt: nu() + 300 * DAG, cost: 100, value: 5, usable: Math.floor(k.punten / 100) * 100 });
  const alsBestelling = (o: Bestelling) => ({
    id: o.id, number: String(o.id), status: o.status, date: iso(o.createdAt), total: dollars(o.total), currency: "USD", paid: toestand(o) === "paid", source: "sleepstore_next", items: o.lines.reduce((n, l) => n + l.qty, 0), hasInvoice: toestand(o) === "paid",
    orderKey: o.key, shippingTotal: dollars(o.shipping), discount: dollars((o.used / 100) * 500), amounts: { srd: Math.round((o.total * 39) / 100), eur: Math.round((o.total * 0.92) / 100) }, restore: o.restore ?? null, pointsUsed: o.used, fulfilment: o.fulfilment,
    lines: o.lines.map((l) => ({ name: l.name, qty: l.qty, total: dollars(l.cents * l.qty), productId: l.productId, variationId: l.variationId })), proofs: o.proofs.filter((p) => p.van === "klant").map(({ id, at, status, pdf, reason }) => ({ id, at, status, pdf, mine: true, ...(reason ? { reason } : {}) })),
  });

  function core(methode: string, url: URL, b: Los): readonly [number, unknown] {
    const pad = url.pathname.replace("/wp-json/sleepstore/v1", "");
    if (s.corePlat) return [500, { code: "internal_server_error" }];
    if (s.uit.includes(`${methode} ${pad}`)) return [404, { code: "rest_no_route" }];
    switch (`${methode} ${pad}`) {
      case "GET /health": return [200, { version: "0.12.0", live: false, modules: s.modules }];
      case "GET /rates": return s.koers ? [200, { ...s.koers, updatedAt: nu() }] : fout(503, "ssc_off", "Geen koers.");
      case "GET /reviews": return [200, { score: "4.9", count: 19, reviews: [] }];
      case "GET /stock": return [200, { at: nu(), products: snapshot.products.map((p) => {
        const vs = p.variations.map((v) => { const x = variant(v, p); return { id: v.id, inStock: x.stock_status !== "outofstock", low: x.stock_status === "instock" && typeof x.stock_quantity === "number" && x.stock_quantity <= 2 }; });
        return { id: p.id, inStock: vs.length ? vs.some((v) => v.inStock) : product(p).stock_status !== "outofstock", low: false, ...(vs.length ? { variations: vs } : {}) };
      }) }];
      case "POST /stock-alert": s.seintjes.push(b); return [200, { ok: true }];
      case "POST /search-log": case "POST /reco-log": return [200, { ok: true }];
      case "GET /auth/methods": return [200, { wa: true, countries: ["597", "31"] }];
      case "POST /auth/start": s.gestuurd++; return [200, { token: `t${s.gestuurd}:${String(b.target).replace(/\D/g, "").slice(-2)}:${String(b.target)}`, expiresIn: 600, resendIn: 1 }];
      case "POST /auth/verify": {
        const t = String(b.token);
        // Na vijf foute pogingen is de code op, ook voor de goede cijfers; het antwoord blijft hetzelfde (contract).
        if (b.code !== "123456" || (s.mis[t] ?? 0) >= 5) { s.mis[t] = (s.mis[t] ?? 0) + 1; return fout(401, "ssc_code", "Deze code klopt niet of is verlopen. Vraag een nieuwe code aan."); }
        const k = s.klanten.find((x) => String(x.id) === t.split(":")[1] || x.email === t.split(":")[2]);
        if (t.split(":")[1] === "77") return [200, { status: "proof" }];
        return [200, k ? { status: "session", customerId: k.id, sessionVersion: k.versie } : { status: "name" }];
      }
      case "POST /auth/order": return b.order === "9000" ? [200, { status: "session", customerId: 22, sessionVersion: 1 }] : fout(401, "ssc_order", "Dit bestelnummer hoort niet bij dit nummer.");
      case "POST /auth/complete": {
        const k: Klant = { id: 33, voornaam: String(b.firstName), achternaam: String(b.lastName), nummer: "+597 8000033", email: String(b.email ?? ""), versie: 1, punten: 0, onderweg: 0, codes: [], historie: [] };
        s.klanten = [...s.klanten.filter((x) => x.id !== 33), k];
        return [200, { status: "session", customerId: 33, sessionVersion: 1 }];
      }
      case "POST /checkout/resolve": {
        const o = s.bestellingen.find((x) => x.checkoutId === b.checkoutId);
        const k = s.klanten.find((x) => x.id === b.customer && x.versie === b.v);
        return [200, { orderId: o?.id ?? null, busy: false, customerId: k?.id ?? null }];
      }
    }
    if (pad.startsWith("/payment/")) {
      const o = s.bestellingen.find((x) => x.id === Number(b.order));
      const betaler = typeof b.code === "string";
      if (!o || o.weg || (betaler ? o.code !== b.code : o.key !== b.key)) return fout(404, "ssc_not_found", "We kunnen deze bestelling niet tonen.");
      const van = betaler ? ("betaler" as const) : ("klant" as const);
      if (pad === "/payment/view") return [200, scherm(o, betaler)];
      if (pad === "/payment/proof") {
        if (s.uploadFout) return fout(s.uploadFout.status, s.uploadFout.code, s.uploadFout.message);
        if (toestand(o) === "paid") return fout(409, "ssc_proof_closed", "Deze bestelling is al betaald.");
        const data = Buffer.from(String(b.file), "base64");
        const pdf = data.subarray(0, 1024).includes("%PDF-");
        const r = b.replace as { id: number; token: string } | undefined;
        if (r) {
          const oud = o.proofs.find((p) => p.id === r.id);
          if (!oud) return fout(404, "ssc_proof_gone", "Dit bewijs is er niet meer. Ververs de pagina.");
          if (oud.token !== r.token && !b.customer) return fout(404, "ssc_proof_gone", "Dit bewijs is er niet meer. Ververs de pagina.");
          o.proofs = o.proofs.filter((p) => p !== oud);
        }
        const p = { id: 1 + Math.max(0, ...s.bestellingen.flatMap((x) => x.proofs.map((y) => y.id))), at: iso(), status: "new", van, token: `tok${nu()}${o.proofs.length}`, pdf, hash: createHash("sha256").update(data).digest("hex") };
        o.proofs.push(p);
        const restored = !!o.restoring;
        if (restored) { o.restoring = false; o.status = "on-hold"; }
        return [201, { proof: { id: p.id, at: p.at, status: "new", mine: true, pdf }, token: p.token, restored }];
      }
      if (pad === "/payment/proof/remove") {
        const p = o.proofs.find((x) => x.id === Number(b.proof) && x.token === b.token);
        if (!p) return fout(404, "ssc_proof_gone", "Dit bewijs is er niet meer. Ververs de pagina.");
        o.proofs = o.proofs.filter((x) => x !== p);
        return [200, { ok: true }];
      }
      if (pad === "/payment/restore") {
        if (betaler || !o.restore?.can) return fout(409, "ssc_restore_late", "Terughalen kan niet meer. Je kunt wel opnieuw bestellen.");
        o.restoring = true;
        return [200, scherm(o, false)];
      }
    }
    // Alles hieronder is van één klant, en alleen met de juiste versie van de sessie.
    const k = s.klanten.find((x) => x.id === Number(url.searchParams.get("customer") ?? b.customer));
    if (!k || k.versie !== Number(url.searchParams.get("v") ?? b.v)) return fout(401, "ssc_session", "Log opnieuw in.");
    const van = s.bestellingen.filter((o) => o.customerId === k.id).reverse();
    const een = /^\/me\/orders\/(\d+)(\/invoice)?$/.exec(pad);
    if (een) {
      const o = van.find((x) => x.id === Number(een[1]));
      if (!o) return fout(404, "ssc_not_found", "Deze bestelling bestaat niet.");
      if (een[2]) return toestand(o) === "paid" ? [200, { filename: `factuur-${o.id}.pdf`, pdf: Buffer.from(`%PDF-1.4\nFactuur ${o.id}`).toString("base64") }] : fout(404, "ssc_no_pdf", "Er is nog geen factuur.");
      return [200, alsBestelling(o)];
    }
    const bewijs = /^\/me\/proofs\/(\d+)$/.exec(pad);
    if (bewijs) {
      const p = van.flatMap((o) => o.proofs).find((x) => x.id === Number(bewijs[1]) && x.van === "klant");
      return p ? [200, { mime: p.pdf ? "application/pdf" : "image/jpeg", file: Buffer.from("qa-bewijs").toString("base64") }] : fout(404, "ssc_not_found", "Niet gevonden.");
    }
    switch (`${methode} ${pad}`) {
      case "GET /me": return [200, ik(k)];
      case "POST /me": Object.assign(k, { voornaam: b.firstName ?? k.voornaam, achternaam: b.lastName ?? k.achternaam }); return [200, ik(k)];
      case "GET /me/orders": return [200, van.map(alsBestelling)];
      case "GET /me/points": return [200, { ...saldo(k), coupons: k.codes, history: k.historie }];
      case "POST /me/points/redeem": {
        if (!s.inwissel[String(b.key)]) {
          if (k.punten < 100) return fout(409, "ssc_points", "Je hebt nog niet genoeg punten om in te wisselen.");
          k.punten -= 100;
          const c = { code: "SS-7K3M-Q9PD", amount: 5, used: false, usedAt: 0, expires: nu() + 365 * DAG, status: "open" };
          k.codes = [c, ...k.codes];
          s.inwissel[String(b.key)] = c;
        }
        return [200, { ...saldo(k), ...s.inwissel[String(b.key)] }];
      }
      case "POST /auth/logout-all": k.versie++; return [200, { ok: true }];
      case "POST /me/phone/start": return [200, { new: { token: `n:${b.phone}`, expiresIn: 600, resendIn: 1 }, old: { token: "o", expiresIn: 600, resendIn: 1 } }];
      case "POST /me/phone/confirm":
        if (b.newCode !== "123456") return fout(401, "ssc_code", "Deze code klopt niet.", { field: "new" });
        if (b.oldCode !== "123456") return fout(401, "ssc_code", "Deze code klopt niet.", { field: "old" });
        k.nummer = String(b.newToken).slice(2);
        return [200, { customerId: k.id, sessionVersion: k.versie }];
      case "POST /me/email/start": return [200, { token: `m:${b.email}`, expiresIn: 600, resendIn: 1 }];
      case "POST /me/email/confirm":
        if (b.code !== "123456") return fout(401, "ssc_code", "Deze code klopt niet.");
        k.email = String(b.token).slice(2);
        return [200, { customerId: k.id, sessionVersion: k.versie }];
    }
    return [404, { code: "rest_no_route" }];
  }

  const lichaam = async (req: IncomingMessage) => { let r = ""; for await (const d of req) r += d; return r; };
  const json = (res: ServerResponse, status: number, body: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));

  const winkel = https({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    const url = new URL(req.url ?? "/", "https://localhost");
    const methode = req.method ?? "GET";
    const raw = await lichaam(req);
    // Foto's: een grijs vlak. De echte foto's komen alleen uit de echte mediabibliotheek.
    if (url.pathname.startsWith("/wp-content/")) return res.writeHead(200, { "Content-Type": "image/svg+xml", "Cache-Control": "max-age=3600" }).end('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><rect width="800" height="800" fill="#cfcac0"/></svg>');
    s.verzoeken.push(`${methode} ${url.pathname}`);
    if (s.plat) return json(res, 500, { code: "internal_server_error" });
    if (url.pathname === "/wp-json/sleepstore/v1") {
      const routes: Record<string, { methods: string[] }> = {};
      for (const r of ROUTES.filter((x) => !s.uit.includes(x))) {
        const [m, p] = r.split(" ");
        (routes[`/sleepstore/v1${p.replace(/:id/g, "(?P<id>\\d+)")}`] ??= { methods: [] }).methods.push(m);
      }
      return json(res, 200, { routes });
    }
    const body = raw ? (JSON.parse(raw) as Los) : {};
    if (url.pathname.startsWith("/wp-json/sleepstore/v1/")) {
      const ts = String(req.headers["x-ssc-timestamp"]);
      const goed = createHmac("sha256", QA_GEHEIM).update(`${ts}\n${methode}\n${(req.url ?? "").replace("/wp-json", "")}\n${raw}`).digest("hex") === req.headers["x-ssc-signature"];
      const [status, antwoord] = goed ? core(methode, url, body) : [401, { code: "ssc_signature", message: "Handtekening klopt niet." }];
      return json(res, status, antwoord);
    }
    if (url.pathname === "/wp-json/wc/v3/orders" && s.traagBestellen) await new Promise((k) => setTimeout(k, s.traagBestellen));
    const uit = woo(methode, url, body);
    if (uit === "verlies") return req.socket.destroy();
    return json(res, uit[0], uit[1]);
  });
  await new Promise<void>((klaar, mis) => winkel.once("error", mis).listen(poort, "127.0.0.1", klaar));

  const stuur = http(async (req, res) => {
    const raw = await lichaam(req);
    const b = raw ? (JSON.parse(raw) as Los) : {};
    if (req.url === "/nul") { s = begin(); return json(res, 200, {}); }
    if (req.url === "/zet") { Object.assign(s, b); return json(res, 200, {}); }
    if (req.url === "/bestelling") {
      const o = s.bestellingen.find((x) => x.id === Number(b.id));
      if (o) Object.assign(o, b);
      else {
        const id = volgend++;
        s.bestellingen.push({
          id, status: "on-hold", key: `wc_order_qa${createHash("sha256").update(`k${id}`).digest("hex").slice(0, 16)}`, code: createHash("sha256").update(`c${id}`).digest("hex").slice(0, 24), total: 12100, shipping: 0, fulfilment: "pickup", currency: null,
          checkoutId: `qa-${id}`, expected: "121.00", customerId: 0, lines: [{ productId: 7431, variationId: 7434, qty: 1, name: "Jersey hoeslaken Wit", cents: 2500 }, { productId: 23160, variationId: 23193, qty: 1, name: "Hotel Verenkussen, 2 kussens", cents: 9600 }],
          used: 0, createdAt: nu() - 7200, proofs: [], meta: {}, billing: { first_name: "Geheimevoornaam", last_name: "Geheimeachternaam", phone: "+5978000099", email: "geheim@voorbeeld.test", address_1: "Geheimestraat 1" }, ...b,
        } as Bestelling);
        return json(res, 200, s.bestellingen.at(-1));
      }
      return json(res, 200, o);
    }
    return json(res, 200, s);
  }).listen(stuurpoort, "127.0.0.1");
  return { cert, stop: () => { winkel.close(); stuur.close(); winkel.closeAllConnections(); stuur.closeAllConnections(); } };
}
