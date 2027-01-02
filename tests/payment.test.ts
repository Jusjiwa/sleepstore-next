// Betaalscherm, bewijzen, terughalen en Mijn account, met een nagemaakte SleepStore Core (fetch).
import { createHmac } from "node:crypto";
import { execSync } from "node:child_process";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_PAYMENTS, PROOF_MAX_BYTES, dayLabel, receivedLabel } from "@/lib/payment";
import { resetEnv } from "@/lib/server/env";

const jar = vi.hoisted(() => new Map<string, string>());
/** Elke test heeft een eigen bezoeker: foute links tellen per adres door. */
const visitor = vi.hoisted(() => ({ n: 0 }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {}, revalidateTag: vi.fn() }));
vi.mock("next/server", async (original) => ({ ...(await original<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": `10.0.0.${visitor.n}` }),
  cookies: async () => ({ get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined), set: (k: string, v: string) => void jar.set(k, v), delete: (k: string) => void jar.delete(k) }),
}));

const fetchMock = vi.fn<typeof fetch>();
const answer = (status: number, body: unknown) => fetchMock.mockResolvedValueOnce(Response.json(body, { status }));
const LIVE = { DEMO_MODE: "false", WOOCOMMERCE_URL: "https://winkel.test", WOOCOMMERCE_CONSUMER_KEY: "k", WOOCOMMERCE_CONSUMER_SECRET: "s", WOOCOMMERCE_WEBHOOK_SECRET: "hook", SLEEPSTORE_CORE_SECRET: "x".repeat(32), SESSION_SECRET: "y".repeat(32) };
const use = (vars: Record<string, string>) => {
  for (const [k, v] of Object.entries(vars)) vi.stubEnv(k, v);
  resetEnv();
};
const signIn = async () => (await import("@/lib/server/session")).writeSession({ customerId: 12, sessionVersion: 3 });
const sent = (i = 0) => ({ url: String(fetchMock.mock.calls[i][0]), body: JSON.parse(String(fetchMock.mock.calls[i][1]?.body || "null")) });

beforeEach(() => {
  visitor.n++;
  vi.stubGlobal("fetch", fetchMock);
  use(LIVE);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
  jar.clear();
  resetEnv();
});

const KEY = "wc_order_abc123";
const CODE = "9f2c".repeat(6);
const shared = {
  state: "open", payer: false, number: "12345", amounts: { usd: "334.00", srd: 13026, eur: 297 },
  proofs: [] as object[], canUpload: true, whatsapp: { number: null, text: "Hier is mijn betaalbewijs voor bestelling #12345, code K7QM." } as object | null,
};
const view = {
  ...shared, createdAt: "2027-01-02T10:00:00+00:00", fulfilment: "pickup", lines: [{ name: "Hotel Verenkussen", qty: 2, total: "96.50" }, { name: "Hoeslaken", qty: 1, total: "227.50" }],
  shipping: "10.00", payerCode: CODE as string | null, soldOut: [] as string[], restore: null as object | null, restoring: false,
};
const page = async (raw: object, status = 200, query: Record<string, string> = { key: KEY }) => {
  answer(status, raw);
  return (await import("@/lib/server/payment")).getPaymentPage("4711", query);
};
const GONE = { code: "ssc_not_found", message: "We kunnen deze bestelling niet tonen.", data: { status: 404 } };

describe("betaalscherm van de klant", () => {
  it("open: bedragen, rekeningen per munt, betaallink en WhatsApp", async () => {
    const r = await page(view, 200, { key: KEY, munt: "EUR" });
    expect(sent()).toEqual({ url: "https://winkel.test/wp-json/sleepstore/v1/payment/view", body: { order: 4711, key: KEY } });
    if (r.status !== "ok") throw new Error(r.status);
    expect(r).toMatchObject({ currency: "EUR", signedIn: false, access: { order: 4711, key: KEY } });
    expect(r.view).toMatchObject({ mode: "live", state: "open", amounts: { usdCents: 33400, srd: 13026, eur: 297 }, shippingCents: 1000, points: 324, payerPath: `/betalen/4711?code=${CODE}` });
    expect(r.view.transfer).toEqual({
      bank: "DSB", beneficiary: "SleepStore N.V.", description: "Bestelling 12345",
      options: [
        { currency: "SRD", account: "11709898", label: "SRD 13.026", copy: "13026" },
        { currency: "USD", account: "11709928", label: "$334", copy: "334" },
        { currency: "EUR", account: "11709936", label: "€297", copy: "297" },
      ],
    });
    expect(r.view.whatsappUrl).toMatch(/^https:\/\/wa\.me\/\d+\?text=Hier%20is%20mijn/);
  });
  it.each([
    ["bewijs binnen", { proofs: [{ id: 7, at: "2027-01-04T14:05:00+00:00", status: "new", mine: true, pdf: false }], whatsapp: null, payerCode: null }, { payerPath: null, whatsappUrl: null, state: "open" }, true],
    ["afgekeurd", { proofs: [{ id: 7, at: "2027-01-04T14:05:00+00:00", status: "rejected", mine: true, pdf: true, reason: "amount" }] }, { proofs: [{ id: 7, at: "2027-01-04T14:05:00+00:00", status: "rejected", mine: true, pdf: true, reason: "amount" }] }, true],
    ["uitverkocht", { state: "soldout", soldOut: ["Hoeslaken"], payerCode: null }, { state: "soldout", soldOut: ["Hoeslaken"] }, false],
    ["betaald", { state: "paid", canUpload: false, whatsapp: null, payerCode: null }, { state: "paid", canUpload: false }, false],
    ["vervallen", { state: "cancelled", payerCode: null, restore: { can: true, until: "2027-01-16" } }, { state: "cancelled", restore: { can: true, until: "2027-01-16" } }, false],
    ["teruggehaald", { restoring: true }, { state: "open", restoring: true }, true],
    ["zonder koers", { amounts: { usd: "334.00", srd: null, eur: null } }, { amounts: { usdCents: 33400, srd: null, eur: null } }, true],
  ])("%s, met bankgegevens alleen als er betaald mag worden", async (_, raw, want, bank) => {
    const r = await page({ ...view, ...raw });
    if (r.status !== "ok") throw new Error(r.status);
    expect(r.view).toMatchObject(want);
    expect(r.view.transfer !== null).toBe(bank);
  });
  it("verkeerde sleutel, verkeerd nummer en verlopen link geven hetzelfde antwoord", async () => {
    const { getPaymentPage } = await import("@/lib/server/payment");
    expect(await page(GONE, 404)).toEqual({ status: "not_found" });
    fetchMock.mockClear();
    for (const [id, key] of [["4711", "fout"], ["4711", ""], ["0", KEY], ["../7", KEY], ["1e3x", KEY]]) expect(await getPaymentPage(id, { key })).toEqual({ status: "not_found" });
    expect(await getPaymentPage("4711", { key: [KEY, KEY] })).toEqual({ status: "not_found" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("storing, time-out, module uit en een onleesbaar antwoord zijn geen 'bestaat niet'", async () => {
    expect(await page({ code: "internal_server_error" }, 500)).toEqual({ status: "unavailable" });
    expect(await page({ code: "rest_no_route" }, 404)).toEqual({ status: "unavailable" });
    expect(await page({ ...view, amounts: { usd: "gratis", srd: 1, eur: 1 } })).toEqual({ status: "unavailable" });
    fetchMock.mockRejectedValueOnce(new DOMException("te laat", "TimeoutError"));
    expect(await (await import("@/lib/server/payment")).getPaymentPage("4711", { key: KEY })).toEqual({ status: "unavailable" });
  });
  it("?demo= doet niets op de echte site", async () => {
    const r = await page(GONE, 404, { demo: "betaald" });
    expect(r).toEqual({ status: "not_found" });
  });
  it("neemt punten, account en gekozen munt over, en blijft werken met een oudere Core of een rare waarde", async () => {
    const ok = async (raw: object, query?: Record<string, string>) => { const r = await page({ ...view, ...raw }, 200, query); if (r.status !== "ok") throw new Error(r.status); return r; };
    const nieuw = await ok({ points: { used: 300, discount: "15.00" }, account: true, currency: "SRD" });
    expect(nieuw.currency).toBe("SRD");
    expect(nieuw.view).toMatchObject({ points: 324, spent: { used: 300, discountCents: 1500 }, account: true, chosenCurrency: "SRD" });
    expect((await ok({ currency: "SRD" }, { key: KEY, munt: "EUR" })).currency).toBe("EUR");
    const oud = await ok({});
    expect(oud.view).toMatchObject({ spent: null, chosenCurrency: null });
    expect(oud.view).not.toHaveProperty("account");
    expect((await ok({ points: "veel", account: "ja", currency: "GBP" })).view).toMatchObject({ spent: null, chosenCurrency: null });
  });
  it("remt foute links af per adres, en laat een goede link bij een vaak geraden bestelling gewoon door", async () => {
    const { getPaymentPage } = await import("@/lib/server/payment");
    // Elke keer een andere bestelling: dit is de grens per adres.
    for (let i = 0; i < 30; i++) {
      answer(404, GONE);
      expect(await getPaymentPage(String(9000 + i), { key: KEY }), String(i)).toEqual({ status: "not_found" });
    }
    fetchMock.mockClear();
    expect(await getPaymentPage("4711", { key: KEY })).toEqual({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
    for (let n = 0; n < 30; n++) { visitor.n++; await page(GONE, 404); }
    visitor.n++;
    expect((await page(view)).status).toBe("ok");
    await page(GONE, 404);
    fetchMock.mockClear();
    expect(await getPaymentPage("4711", { key: KEY })).toEqual({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("toont datums in Surinaamse tijd", () => {
    expect(receivedLabel("2027-01-04T14:05:00+00:00")).toBe("4 januari, 11:05");
    expect(dayLabel("2027-01-16")).toBe("16 januari");
  });
});

describe("pagina voor wie betaalt", () => {
  it("geeft nooit iets over de klant door, ook niet als Core het per ongeluk stuurt", async () => {
    answer(200, { ...view, payer: true, name: "Jan Jansen" });
    const { getPayerPage } = await import("@/lib/server/payment");
    const r = await getPayerPage("4711", { code: CODE, key: KEY });
    expect(sent().body).toEqual({ order: 4711, code: CODE });
    if (r.status !== "ok") throw new Error(r.status);
    expect(Object.keys(r.view).sort()).toEqual(["amounts", "canUpload", "mode", "number", "payer", "proofs", "state", "transfer", "whatsappUrl"]);
    expect(JSON.stringify(r)).not.toMatch(/Jansen|Verenkussen|wc_order/);
  });
  it("werkt niet met de sleutel van de klant, en een antwoord voor de klant komt er niet door", async () => {
    const { getPayerPage } = await import("@/lib/server/payment");
    expect(await getPayerPage("4711", { key: KEY })).toEqual({ status: "not_found" });
    expect(await getPayerPage("4711", { code: KEY })).toEqual({ status: "not_found" });
    expect(fetchMock).not.toHaveBeenCalled();
    answer(200, view);
    expect(await getPayerPage("4711", { code: CODE })).toEqual({ status: "unavailable" });
  });
});

const bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const JPG = bytes("\xff\xd8\xff\xe0foto");
const PROOF = { id: 8, at: "2027-01-04T14:05:00+00:00", status: "new", mine: true, pdf: false };
let ip = 0;
const headers = (extra: Record<string, string> = {}) => ({ origin: "https://sleepstore.test", host: "sleepstore.test", "x-forwarded-for": `10.0.0.${++ip}`, ...extra });
const upload = async (fields: Record<string, string>, file: Uint8Array | null = JPG, h: Record<string, string> = {}) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  if (file) form.append("file", new Blob([file as BlobPart], { type: "image/jpeg" }), "bon.jpg");
  const { POST } = await import("@/app/api/betaling/bewijs/route");
  return POST(new Request("https://sleepstore.test/api/betaling/bewijs", { method: "POST", headers: headers(h), body: form }));
};
const call = async (path: "bewijs/verwijderen" | "terughalen", body: unknown, h: Record<string, string> = {}) => {
  const { POST } = path === "terughalen" ? await import("@/app/api/betaling/terughalen/route") : await import("@/app/api/betaling/bewijs/verwijderen/route");
  return POST(new Request(`https://sleepstore.test/api/betaling/${path}`, { method: "POST", headers: headers(h), body: JSON.stringify(body) }));
};

describe("bewijs uploaden", () => {
  it("stuurt het bestand als base64, met 25 seconden en zonder naam", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    answer(201, { proof: PROOF, token: "tok", restored: false });
    const r = await upload({ order: "4711", key: KEY });
    expect(r.status).toBe(201);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ ok: true, proof: PROOF, token: "tok", restored: false });
    expect(sent()).toEqual({ url: "https://winkel.test/wp-json/sleepstore/v1/payment/proof", body: { order: 4711, key: KEY, file: Buffer.from(JPG).toString("base64") } });
    expect(timeout).toHaveBeenCalledWith(25_000);
  });
  it.each([
    ["png", "\x89PNG\r\n\x1a\nrest"], ["webp", "RIFF\0\0\0\0WEBPVP8 "], ["heic", "\0\0\0\x18ftypheic"], ["heif", "\0\0\0\x18ftypmif1"], ["pdf", "%PDF-1.7"],
  ])("neemt %s aan op inhoud", async (_, head) => {
    answer(201, { proof: PROOF, token: "tok", restored: false });
    expect((await upload({ order: "4711", code: CODE }, bytes(head))).status).toBe(201);
    expect(sent().body).toMatchObject({ code: CODE });
  });
  it.each([["html", "<html><script>alert(1)</script>"], ["svg", "<svg xmlns='http://www.w3.org/2000/svg'/>"], ["exe", "MZ\x90\0"], ["gif", "GIF89a"], ["video", "\0\0\0\x18ftypmp42"], ["leeg", ""]])("weigert %s dat zich als foto voordoet", async (_, head) => {
    const r = await upload({ order: "4711", key: KEY }, bytes(head));
    expect(r.status).toBe(415);
    expect(await r.json()).toMatchObject({ ok: false, code: "ssc_proof_type" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("weigert te groot, ook als de browser het vooraf zegt", async () => {
    const big = new Uint8Array(PROOF_MAX_BYTES + 1);
    big.set(JPG);
    expect((await upload({ order: "4711", key: KEY }, big)).status).toBe(413);
    expect((await upload({ order: "4711", key: KEY }, JPG, { "content-length": "9000000" })).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("geeft bij elke fout in sleutel of code hetzelfde antwoord", async () => {
    answer(404, GONE);
    const wrong = await (await upload({ order: "4711", key: KEY })).json();
    for (const f of [{ order: "4711", key: "x" }, { order: "4711" }, { order: "4711", key: KEY, code: CODE }, { order: "4711", code: CODE.slice(1) }, { key: KEY }] as Record<string, string>[]) {
      const r = await upload(f);
      expect(r.status).toBe(404);
      expect(await r.json()).toEqual(wrong);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("vervangt met token zonder de sessie mee te sturen, en zonder token alleen ingelogd", async () => {
    await signIn();
    answer(201, { proof: PROOF, token: "tok2", restored: false });
    await upload({ order: "4711", key: KEY, replaceId: "7", replaceToken: "tok" });
    expect(sent().body).toMatchObject({ replace: { id: 7, token: "tok" } });
    expect(sent().body).not.toHaveProperty("customer");
    answer(201, { proof: PROOF, token: "tok3", restored: false });
    await upload({ order: "4711", key: KEY, replaceId: "7" });
    expect(sent(1).body).toMatchObject({ replace: { id: 7, token: "" }, customer: 12, v: 3 });
  });
  it("een gewone upload stuurt nooit een sessie mee: een verlopen sessie mag hem niet tegenhouden", async () => {
    await signIn();
    answer(201, { proof: PROOF, token: "tok", restored: false });
    await upload({ order: "4711", key: KEY });
    expect(sent().body).not.toHaveProperty("customer");
  });
  it.each([
    [409, "ssc_proof_max", 409], [422, "ssc_proof_unreadable", 422], [503, "ssc_off", 503], [500, "internal_server_error", 503],
  ])("geeft %i %s door als %i", async (status, code, want) => {
    answer(status, { code, message: "tekst", data: { status } });
    const r = await upload({ order: "4711", key: KEY });
    expect(r.status).toBe(want);
    expect(await r.json()).toMatchObject({ ok: false, code: code.startsWith("ssc_") ? code : "network" });
  });
  it("een time-out is een nette storing", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("te laat", "TimeoutError"));
    expect((await upload({ order: "4711", key: KEY })).status).toBe(503);
  });
  it("logt nooit iets", async () => {
    const logs = (["log", "info", "warn", "error"] as const).map((k) => vi.spyOn(console, k).mockImplementation(() => {}));
    answer(500, {});
    await upload({ order: "4711", key: KEY });
    for (const l of logs) expect(l).not.toHaveBeenCalled();
  });
  it("hooguit 20 per uur, en alleen vanaf onze eigen site", async () => {
    const from = { "x-forwarded-for": "10.9.9.9" };
    for (let i = 0; i < 20; i++) expect((await upload({ order: "1" }, JPG, from)).status).toBe(404);
    expect((await upload({ order: "1" }, JPG, from)).status).toBe(429);
    expect((await upload({ order: "1" }, JPG, { origin: "https://kwaad.test" })).status).toBe(403);
    expect((await upload({ order: "1" }, JPG, { origin: "null", "sec-fetch-site": "cross-site" })).status).toBe(403);
  });
  it("werkt vanaf een pagina met no-referrer, waar de browser Origin null kan sturen", async () => {
    answer(201, { proof: PROOF, token: "tok", restored: false });
    expect((await upload({ order: "4711", key: KEY }, JPG, { origin: "null", "sec-fetch-site": "same-origin" })).status).toBe(201);
  });
});

describe("bewijs weghalen en bestelling terughalen", () => {
  it("haalt alleen weg met een geldige sleutel en geeft fouten door", async () => {
    answer(200, { ok: true });
    expect(await (await call("bewijs/verwijderen", { access: { order: 4711, code: CODE }, proof: 7, token: "tok" })).json()).toEqual({ ok: true });
    expect(sent().body).toEqual({ order: 4711, code: CODE, proof: 7, token: "tok" });
    answer(409, { code: "ssc_proof_checked", message: "Dit bewijs is al gecontroleerd." });
    expect((await call("bewijs/verwijderen", { access: { order: 4711, key: KEY }, proof: 7, token: "tok" })).status).toBe(409);
    expect((await call("bewijs/verwijderen", { access: { order: 4711 }, proof: 7 })).status).toBe(404);
    expect((await call("bewijs/verwijderen", { access: { order: 4711, key: KEY }, proof: 7 }, { origin: "https://kwaad.test" })).status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("terughalen geeft het nieuwe scherm terug, en twee keer tikken mag", async () => {
    for (let i = 0; i < 2; i++) {
      answer(200, { ...view, restoring: true });
      const r = await (await call("terughalen", { access: { order: 4711, key: KEY } })).json();
      expect(r).toMatchObject({ ok: true, view: { state: "open", restoring: true } });
    }
  });
  it("terughalen kan nooit met de betaallink", async () => {
    expect((await call("terughalen", { access: { order: 4711, code: CODE } })).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("zegt wat er op is", async () => {
    answer(409, { code: "ssc_restore_soldout", message: "Niet alles is nog op voorraad.", data: { status: 409, soldOut: ["Hoeslaken"] } });
    const r = await call("terughalen", { access: { order: 4711, key: KEY } });
    expect(r.status).toBe(409);
    expect(await r.json()).toEqual({ ok: false, code: "ssc_restore_soldout", message: "Niet alles is nog op voorraad.", soldOut: ["Hoeslaken"] });
  });
});

const id = (v: string) => ({ params: Promise.resolve({ id: v }) });
describe("Mijn account", () => {
  const order = { id: 5, number: "5", status: "on-hold", source: "sleepstore_next", orderKey: KEY };
  it("Nu betalen stuurt alleen de eigenaar naar het betaalscherm", async () => {
    const { GET } = await import("@/app/api/account/betalen/[id]/route");
    const to = async (v: string) => (await GET(new Request("https://sleepstore.test"), id(v))).headers.get("location");
    expect(await to("5")).toBe("/account"); // niet ingelogd
    expect(fetchMock).not.toHaveBeenCalled();
    await signIn();
    answer(200, order);
    expect(await to("5")).toBe(`/bestelling/5?key=${KEY}`);
    expect(sent().url).toContain("/me/orders/5?customer=12&v=3");
    answer(404, GONE);
    expect(await to("6")).toBe("/account");
    answer(200, { ...order, status: "completed" });
    expect(await to("5")).toBe("/account");
    expect(await to("../me")).toBe("/account");
  });
  it("een bestelling uit de winkel of de oude site heeft geen Nu betalen", async () => {
    const { payHref } = await import("@/lib/server/account");
    expect(payHref(order)).toBe("/api/account/betalen/5");
    expect(payHref({ ...order, source: "kassa" })).toBeNull();
    expect(payHref({ ...order, source: "webshop" })).toBeNull();
    expect(payHref({ ...order, status: "cancelled" })).toBeNull();
  });
  it("een bewijs bekijken kan alleen de eigenaar, en alleen als foto of pdf", async () => {
    const { GET } = await import("@/app/api/account/bewijs/[id]/route");
    expect((await GET(new Request("https://sleepstore.test"), id("7"))).status).toBe(404);
    await signIn();
    answer(200, { mime: "image/jpeg", file: Buffer.from(JPG).toString("base64") });
    const r = await GET(new Request("https://sleepstore.test"), id("7"));
    expect(Object.fromEntries(r.headers)).toMatchObject({ "content-type": "image/jpeg", "x-content-type-options": "nosniff", "cache-control": "private, no-store" });
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(JPG);
    answer(200, { mime: "application/pdf", file: "" });
    expect((await GET(new Request("https://sleepstore.test"), id("7"))).headers.get("content-disposition")).toBe('attachment; filename="betaalbewijs.pdf"');
    answer(200, { mime: "text/html", file: "" });
    expect((await GET(new Request("https://sleepstore.test"), id("7"))).status).toBe(404);
  });
  it("punten: nooit onder nul, en null als sparen uit staat", async () => {
    const { getMyPoints, redeemMyPoints } = await import("@/lib/server/account");
    expect(await getMyPoints()).toBeNull();
    await expect(redeemMyPoints("a".repeat(20))).rejects.toMatchObject({ code: "ssc_session" });
    await signIn();
    answer(200, { total: -40, usable: 0 });
    expect(await getMyPoints()).toMatchObject({ total: 0 });
    answer(404, { code: "rest_no_route" });
    expect(await getMyPoints()).toBeNull();
    await expect(redeemMyPoints("kort")).rejects.toMatchObject({ code: "ssc_key" });
  });
});

describe("demo", () => {
  const all = { ...LIVE, DEMO_MODE: "true" };
  it("laat elke toestand zien en stuurt nooit iets naar een winkel, ook niet met sleutels", async () => {
    use(all);
    const { getPaymentPage, getPayerPage } = await import("@/lib/server/payment");
    const states = await Promise.all(DEMO_PAYMENTS.map((demo) => getPaymentPage("1", { demo }).then((r) => (r.status === "ok" ? r.view.state : r.status))));
    expect(Object.fromEntries(DEMO_PAYMENTS.map((s, i) => [s, states[i]]))).toEqual({
      open: "open", bezorgen: "open", bewijs: "open", bewijsander: "open", gecontroleerd: "open", afgekeurd: "open", onleesbaar: "open", nietontvangen: "open", vol: "open",
      uitverkocht: "soldout", betaald: "paid", vervallen: "cancelled", vervallenlaat: "cancelled", vervallenuitverkocht: "cancelled", teruggehaald: "open", nietgevonden: "not_found", storing: "unavailable",
    });
    const mine = await getPaymentPage("1", {});
    if (mine.status !== "ok") throw new Error();
    expect(mine.view).toMatchObject({ mode: "demo", number: "DEMO" });
    const code = new URL(mine.view.payerPath!, "https://x.test").searchParams.get("code")!;
    expect((await getPayerPage("1", { code })).status).toBe("ok");
    for (const demo of DEMO_PAYMENTS) await getPayerPage("1", { demo });
    expect((await getPaymentPage("1", { key: KEY })).status).toBe("not_found"); // een echte link doet niets in de demo
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("uploaden, weghalen, terughalen, inloggen en bestellingen werken zonder winkel", async () => {
    use(all);
    const { demoKey } = await import("@/lib/server/demo-core");
    expect((await upload({ order: "1", key: demoKey("teruggehaald") })).status).toBe(201);
    expect((await call("bewijs/verwijderen", { access: { order: 1, key: demoKey("bewijs") }, proof: 7, token: "demo" })).status).toBe(200);
    expect(await (await call("terughalen", { access: { order: 1, key: demoKey("vervallen") } })).json()).toMatchObject({ ok: true, view: { restoring: true } });
    expect((await call("terughalen", { access: { order: 1, key: demoKey("vervallenuitverkocht") } })).status).toBe(409);
    const { loginStep } = await import("@/lib/server/login");
    const account = await import("@/lib/server/account");
    expect(await account.getMe()).toBeNull();
    expect(await loginStep({ step: "start", channel: "wa", target: "+597 8123456" })).toMatchObject({ ok: true, step: "code" });
    expect(await loginStep({ step: "verify", code: "000000" })).toMatchObject({ ok: false, code: "ssc_code" });
    expect(await loginStep({ step: "verify", code: "123456" })).toEqual({ ok: true, step: "done" });
    expect(await account.getMe()).toMatchObject({ firstName: "Demo" });
    const orders = await account.getOrders();
    expect(orders.map(account.payHref).filter(Boolean)).toEqual(["/api/account/betalen/5"]);
    // De lijst is compleet: er is geen los verzoek per bestelling nodig, en één bestelling ziet er precies zo uit.
    for (const o of orders) expect(await account.getOrder(o.id)).toEqual({ ...o, date: expect.any(String) });
    expect(orders.find((o) => o.id === 4)).toMatchObject({ pointsUsed: 100, fulfilment: "pickup", proofs: [], lines: [{ qty: 1 }, { total: "91.00" }] });
    expect((await account.getMyPoints())!.coupons.map((c) => [c.used, !!c.usedAt])).toEqual([[false, false], [true, true], [false, false]]);
    expect(orders.find((o) => o.restore?.can)).toMatchObject({ id: 6, amounts: { srd: 4719, eur: 111 } });
    expect(orders.map(account.payPageHref)[0]).toBe(`/bestelling/5?key=${demoKey("open")}`);
    const pdf = Buffer.from((await account.getInvoice(2))!.pdf, "base64").toString("latin1");
    expect(pdf).toMatch(/^%PDF-1\.4[\s\S]*geen echte factuur[\s\S]*%%EOF\n$/);
    expect(pdf.slice(Number(/startxref\n(\d+)/.exec(pdf)![1]))).toMatch(/^xref/);
    expect(await account.getInvoice(5)).toBeNull();
    expect(await account.getMyPoints()).toMatchObject({ usable: 400 });
    expect(await account.redeemMyPoints("a".repeat(20))).toMatchObject({ status: "open" });
    expect(await account.updateMe({ firstName: "Nieuw" })).toMatchObject({ firstName: "Nieuw" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("de Woo client schrijft nooit in de demo", async () => {
    use(all);
    const { createWooClient } = await import("@/lib/server/woo");
    const { getEnv } = await import("@/lib/server/env");
    const woo = createWooClient(getEnv());
    await expect(woo.createOrder({})).rejects.toThrow("woo_demo");
    await expect(woo.updateOrder(1, {})).rejects.toThrow("woo_demo");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("een sessie uit de demo is op de echte site niets waard", async () => {
    use(all);
    await signIn();
    use(LIVE);
    expect(await (await import("@/lib/server/session")).readSession()).toBeNull();
  });
});

describe("webhook van de winkel", () => {
  const hook = async (raw: string, h: Record<string, string>) => {
    const { POST } = await import("@/app/api/woocommerce/webhook/route");
    return (await POST(new Request("https://sleepstore.test/api/woocommerce/webhook", { method: "POST", headers: h, body: raw }))).status;
  };
  it("ververst alleen met een goede handtekening over de ruwe tekst", async () => {
    const { revalidateTag } = await import("next/cache");
    const raw = '{"id": 1}';
    const signature = createHmac("sha256", "hook").update(raw).digest("base64");
    expect(await hook(raw, { "x-wc-webhook-signature": "fout", "x-wc-webhook-topic": "product.updated" })).toBe(401);
    expect(await hook('{"id":1}', { "x-wc-webhook-signature": signature, "x-wc-webhook-topic": "product.updated" })).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(await hook(raw, { "x-wc-webhook-signature": signature, "x-wc-webhook-topic": "product.updated" })).toBe(200);
    expect(revalidateTag).toHaveBeenCalledTimes(1);
  });
});

describe("afspraken met Core die nergens anders worden bewaakt", () => {
  it("de site stuurt nooit zelf een Purchase", () => {
    const code = execSync("grep -rhw Purchase src || true").toString().split("\n").filter((l) => l && !/^\s*(\/\/|\*|\/\*)/.test(l));
    expect(code).toEqual([]);
  });
});
