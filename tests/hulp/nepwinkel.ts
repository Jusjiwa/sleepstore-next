// Een nagebootste SleepStore Core op de eigen computer, met meer dan één klant en met geheugen. De demo in
// src/lib/server/demo-core.ts kent maar één klant; hiermee loopt de gebouwde site door het echte pad: ondertekend
// verzoek, eigen sessie per klant, fouten van de winkel. Alle klanten zijn verzonnen.
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:https";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Bestelling = Record<string, unknown> & { id: number };
interface Klant {
  id: number;
  voornaam: string;
  achternaam: string;
  nummer: string;
  bevestigd: boolean;
  email: string;
  versie: number;
  punten: { total: number; available: number; pending: number };
  codes: object[];
  historie: object[];
  bestellingen: Bestelling[];
}
const nu = () => Math.floor(Date.now() / 1000);
const DAG = 86_400;

const bestelling = (id: number, status: string, extra: object = {}): Bestelling => ({
  id, number: String(id), status, date: new Date(Date.now() - (9000 - id) * 1000).toISOString(), total: "50.00", currency: "USD", paid: status === "completed" || status === "processing",
  source: "sleepstore_next", items: 1, orderKey: `wc_order_geheim${id}`, shippingTotal: "0", discount: "0", amounts: { srd: 1950, eur: 46 }, restore: null, hasInvoice: status === "completed",
  fulfilment: "pickup", lines: [{ name: `Product van ${id}`, qty: 1, total: "50.00", productId: 1, variationId: 0 }], pointsUsed: 0, proofs: [], ...extra,
});
const proof = (id: number, status: string, extra: object = {}) => ({ id, at: new Date().toISOString(), status, mine: true, pdf: false, ...extra });
const klant = (id: number, voornaam: string, achternaam: string, extra: Partial<Klant> = {}): Klant => ({
  id, voornaam, achternaam, nummer: `+597 800 00${id}`, bevestigd: true, email: `${voornaam.toLowerCase()}@voorbeeld.test`, versie: 1, punten: { total: 0, available: 0, pending: 0 }, codes: [], historie: [], bestellingen: [], ...extra,
});

const beginstand = (): Klant[] => [
  klant(11, "Anna", "Annaklant", {
    punten: { total: 147, available: 147, pending: 0 },
    historie: [{ type: "earned", points: 147, order: "8011", date: nu() - 40 * DAG, availableAt: nu() - 26 * DAG }],
    bestellingen: [
      bestelling(8017, "on-hold"),
      bestelling(8016, "on-hold", { proofs: [proof(71, "new")] }),
      bestelling(8015, "on-hold", { proofs: [proof(70, "rejected", { reason: "amount" })] }),
      bestelling(8014, "refunded"),
      bestelling(8013, "completed", { amounts: null }),
      bestelling(8012, "cancelled"),
      bestelling(8011, "completed", { amounts: { srd: 1888, eur: 45 }, source: "kassa" }),
    ],
  }),
  klant(22, "Bert", "Bertklant", { bevestigd: false, email: "" }),
  klant(33, "Carla", "Carlaklant", { punten: { total: -11, available: 0, pending: 0 }, historie: [{ type: "correction", points: -111, order: "1", date: nu(), availableAt: 0 }] }),
];

export interface Nepwinkel {
  url: string;
  klanten: Klant[];
  /** true: elk verzoek krijgt een storing, zoals wanneer WordPress plat ligt. */
  plat: boolean;
  /** Sleutels waarmee is ingewisseld, en of het antwoord daarop verloren moet gaan. */
  inwisselingen: string[];
  verliesAntwoord: boolean;
  /** Elk ondertekend verzoek van de site, zoals "GET /me/orders". */
  verzoeken: string[];
  stop: () => void;
}

export async function startNepwinkel(poort: number): Promise<Nepwinkel> {
  const map = mkdtempSync(join(tmpdir(), "nepwinkel-"));
  const [key, cert] = [join(map, "key.pem"), join(map, "cert.pem")];
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], { stdio: "ignore" });
  const staat = { klanten: beginstand(), plat: false, inwisselingen: [] as string[], verliesAntwoord: false, verzoeken: [] as string[] };

  const saldo = (k: Klant) => ({ ...k.punten, nextAt: 0, expiresAt: 0, cost: 100, value: 5, usable: Math.max(0, Math.floor(k.punten.available / 100) * 100) });
  const ik = (k: Klant) => ({ id: k.id, firstName: k.voornaam, lastName: k.achternaam, email: k.email, phone: k.nummer, verifiedPhone: k.bevestigd ? k.nummer : null, emailVerified: !!k.email, waMarketing: false, mailMarketing: false, address: { street: "", district: "" } });
  const fout = (status: number, code: string, message: string, data: object = {}) => [status, { code, message, data: { status, ...data } }] as const;
  const start = (token: string) => ({ token, expiresIn: 600, resendIn: 1 });
  const sessie = (k: Klant) => ({ status: "session", customerId: k.id, sessionVersion: k.versie });

  const antwoord = (methode: string, url: URL, b: Record<string, unknown>): readonly [number, unknown] => {
    const pad = url.pathname.replace("/wp-json/sleepstore/v1", "");
    staat.verzoeken.push(`${methode} ${pad}`);
    if (staat.plat) return [500, { code: "internal_server_error" }];
    if (pad === "/rates") return [200, { srd: 39, eur: 0.92 }];
    if (pad === "/health") return [200, { version: "0.12.0", live: false, modules: ["koersen", "betaalbewijs", "onbetaald", "punten"] }];
    if (pad === "/auth/methods") return [200, { wa: true, countries: ["597", "31"] }];
    const code = (w: unknown) => (w === "111111" ? fout(401, "ssc_code", "Deze code klopt niet.") : w === "222222" ? fout(429, "ssc_limit", "Te veel pogingen.") : w === "333333" ? fout(401, "ssc_expired", "Deze code is verlopen. Vraag een nieuwe aan.") : null);
    if (pad === "/auth/start") return String(b.target).endsWith("99") ? fout(429, "ssc_limit", "Te veel codes gevraagd.") : [200, start(`klant-${String(b.target).slice(-2)}`)];
    if (pad === "/auth/verify") {
      const mis = code(b.code);
      if (mis) return mis;
      const k = staat.klanten.find((x) => b.token === `klant-${x.id}`);
      return k ? [200, sessie(k)] : [200, { status: "name" }];
    }

    // Alles hieronder is van één klant, en alleen met de juiste versie van de sessie.
    const k = staat.klanten.find((x) => x.id === Number(url.searchParams.get("customer") ?? b.customer));
    if (!k || k.versie !== Number(url.searchParams.get("v") ?? b.v)) return fout(401, "ssc_session", "Log opnieuw in.");
    const een = /^\/me\/orders\/(\d+)$/.exec(pad);
    if (een) {
      const o = k.bestellingen.find((x) => x.id === Number(een[1]));
      return o ? [200, o] : fout(404, "ssc_not_found", "Bestelling niet gevonden.");
    }
    switch (`${methode} ${pad}`) {
      case "GET /me":
        return [200, ik(k)];
      case "POST /me":
        Object.assign(k, { voornaam: b.firstName ?? k.voornaam, achternaam: b.lastName ?? k.achternaam });
        return [200, ik(k)];
      case "GET /me/orders":
        return [200, k.bestellingen];
      case "GET /me/points":
        return [200, { ...saldo(k), coupons: k.codes, history: k.historie }];
      case "POST /me/points/redeem": {
        const nieuw = !staat.inwisselingen.includes(String(b.key));
        staat.inwisselingen.push(String(b.key));
        if (nieuw) {
          if (k.punten.available < 100) return fout(409, "ssc_points", "Je hebt nog niet genoeg punten om in te wisselen.");
          k.punten = { ...k.punten, total: k.punten.total - 100, available: k.punten.available - 100 };
          k.codes = [{ code: "SS-7K3M-Q9PD", amount: 5, used: false, usedAt: 0, expires: nu() + 365 * DAG, status: "open" }, ...k.codes];
          k.historie = [{ type: "redeemed", points: -100, order: "", date: nu(), availableAt: 0 }, ...k.historie];
        }
        if (staat.verliesAntwoord) {
          staat.verliesAntwoord = false;
          return [502, {}];
        }
        return [200, { ...saldo(k), ...k.codes[0] }];
      }
      case "POST /me/phone/start":
        return b.phone === "+597 8000011" ? fout(409, "ssc_same", "Dit is al je nummer.") : [200, { new: start(`nieuw:${b.phone}`), old: start("oud") }];
      case "POST /me/phone/confirm": {
        if (code(b.newCode)) return fout(401, "ssc_code", "Deze code klopt niet.", { field: "new" });
        if (code(b.oldCode)) return fout(401, "ssc_code", "Deze code klopt niet.", { field: "old" });
        k.nummer = String(b.newToken).slice(6);
        k.bevestigd = true;
        return [200, sessie(k)];
      }
      case "POST /me/email/start":
        return [200, start(`mail:${b.email}`)];
      case "POST /me/email/confirm":
        k.email = String(b.token).slice(5);
        return [200, sessie(k)];
      default:
        return fout(404, "ssc_off", "Onbekend.");
    }
  };

  const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, async (req, res) => {
    let raw = "";
    for await (const deel of req) raw += deel;
    const getekend = !!req.headers["x-ssc-signature"];
    const [status, body] = getekend ? antwoord(req.method ?? "GET", new URL(req.url ?? "/", "https://localhost"), raw ? JSON.parse(raw) : {}) : [404, {}];
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
  });
  await new Promise<void>((klaar, mis) => server.once("error", mis).listen(0, "127.0.0.1", klaar)); // een vrije poort
  const { port: winkelpoort } = server.address() as AddressInfo;

  const geheim = "alleen-voor-deze-test-geen-echt-geheim-0000";
  const site: ChildProcess = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(poort)], {
    stdio: "ignore",
    env: {
      ...process.env, IMAGES_UNOPTIMIZED: "1", DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "false", NODE_EXTRA_CA_CERTS: cert,
      WOOCOMMERCE_URL: `https://localhost:${winkelpoort}`, WOOCOMMERCE_CONSUMER_KEY: "test", WOOCOMMERCE_CONSUMER_SECRET: "test", SLEEPSTORE_CORE_SECRET: geheim, SESSION_SECRET: geheim,
    },
  });
  const url = `http://localhost:${poort}`;
  for (let i = 0; ; i++) {
    if (await fetch(`${url}/robots.txt`).then((r) => r.ok, () => false)) break;
    if (i > 80) throw new Error("De site met de nepwinkel start niet. Is er al gebouwd?");
    await new Promise((r) => setTimeout(r, 250));
  }
  return Object.assign(staat, {
    url,
    stop: () => {
      site.kill();
      server.close();
    },
  });
}
