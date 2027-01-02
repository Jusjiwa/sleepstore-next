// Lighthouse op elke openbare pagina, mobiel en desktop, op een bouw zoals Vercel hem maakt: productie, met beeldoptimalisatie.
// Gebruik: npm run test:snelheid [-- /pagina /andere-pagina]. Instellingen:
//   SNELHEID_MODUS=demo   de demo in plaats van de winkel (noindex, dus geen SEO cijfer)   SNELHEID_KEER=5     metingen per pagina en vorm
//   SNELHEID_BOUW=0       niet opnieuw bouwen                                              SNELHEID_NAAM=...   naam van de uitslag
//   SNELHEID_VORM=mobiel  alleen mobiel, of desktop                                        SNELHEID_MAP=.../   waar de uitslag komt
//   SNELHEID_POORT=3214   SNELHEID_LHR=map/   bewaar van elke pagina de hele uitslag van Lighthouse
// Buiten de demo draait de site tegen de nagebootste winkel (tests/hulp/qa-winkel.ts), met indexeren aan en met verzonnen meetnummers. De
// meetscripts zelf komen niet van Meta, Google of Hotjar maar van een leeg bestand op deze computer: zo gaat er niets naar buiten en is te
// zien of de site ze tijdens het laden opvraagt. Wat die scripts zelf kosten meet je dus pas op de echte site (scripts/snelheid-live.mts).
// Draait er iets anders op deze computer, dan schommelen de cijfers: de drukte staat in de kop van de uitslag.
import { chromium } from "@playwright/test";
import lighthouse, { desktopConfig } from "lighthouse";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import { cpus, loadavg, tmpdir } from "node:os";
import { join } from "node:path";
import { QA_GEHEIM, startQaWinkel, type Bestelling } from "../tests/hulp/qa-winkel.ts";
import { lees, schrijf, type Rij, type Vorm } from "./hulp/lighthouse.mts";

const DEMO = process.env.SNELHEID_MODUS === "demo";
const KEER = Number(process.env.SNELHEID_KEER) || 5;
const POORT = Number(process.env.SNELHEID_POORT) || 3214;
const MAP = process.env.SNELHEID_MAP || ".snelheid/";
const SITE = `http://localhost:${POORT}`;
const NAAM = process.env.SNELHEID_NAAM || `${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}-${DEMO ? "demo" : "winkel"}`;
const VORMEN = (["mobiel", "desktop"] as Vorm[]).filter((v) => !process.env.SNELHEID_VORM || v === process.env.SNELHEID_VORM);
/** Iets in de mand, voor afrekenen met een formulier. Uit de momentopname van de winkel. */
const MAND = [{ productId: 23160, variationId: 23192, qty: 2, name: "Hotel Verenkussen", variant: "", image: "/ontwerp/producten/hotel-veren.webp", priceCents: 4800, href: "/product/hotel-verenkussen" }];
const MET_MAND = "/afrekenen (gevulde mand)";

// Een server die er al staat kan een andere bouw zijn: dan meet je iets anders dan je denkt.
if (await fetch(SITE).catch(() => null)) throw new Error(`Op poort ${POORT} draait al iets. Stop dat eerst, of kies een andere poort met SNELHEID_POORT.`);

const winkel = await startQaWinkel(3294, 3293);
// De server haalt productfoto's op bij sleepstore.sr. Loopt internet hier via een proxy met een eigen certificaat, dan moet Node dat ook kennen.
const werk = mkdtempSync(join(tmpdir(), "snelheid-"));
const ca = join(werk, "ca.pem");
writeFileSync(ca, [winkel.cert, process.env.NODE_EXTRA_CA_CERTS].map((f) => (f && existsSync(f) ? readFileSync(f, "utf8") : "")).join("\n"));
const env = {
  ...process.env,
  NODE_EXTRA_CA_CERTS: ca,
  NODE_USE_ENV_PROXY: "1",
  IMAGES_UNOPTIMIZED: "",
  NEXT_TELEMETRY_DISABLED: "1",
  ...(DEMO
    ? { DEMO_MODE: "true" }
    : {
        DEMO_MODE: "false", LIVE_CHECKOUT_ENABLED: "true", VERCEL_ENV: "production", NEXT_PUBLIC_ALLOW_INDEXING: "true",
        WOOCOMMERCE_URL: "https://testwinkel.sleepstore.sr", TESTWINKEL_HOST: "testwinkel.sleepstore.sr", TESTWINKEL_NAAR: "https://localhost:3294", NODE_OPTIONS: `--import=${new URL("./hulp/testwinkel.mjs", import.meta.url).pathname}`, WOOCOMMERCE_CONSUMER_KEY: "ck_test", WOOCOMMERCE_CONSUMER_SECRET: "cs_test", WOO_SHIPPING_ZONE_ID: "1", WOO_SHIPPING_METHOD_INSTANCE_ID: "2",
        SLEEPSTORE_CORE_SECRET: QA_GEHEIM, SESSION_SECRET: QA_GEHEIM, NEXT_PUBLIC_META_PIXEL_ID: "10000000000000", NEXT_PUBLIC_GA_ID: "G-QATEST0000", NEXT_PUBLIC_HOTJAR_ID: "10000",
      }),
};
const NEXT = "node_modules/next/dist/bin/next";
const leeg = createServer({ cert: readFileSync(winkel.cert), key: readFileSync(winkel.cert.replace("cert.pem", "key.pem")) }, (_, a) => a.writeHead(200, { "content-type": "text/javascript", "access-control-allow-origin": "*", "cache-control": "max-age=31536000" }).end("/* stand-in */")).listen(3292);

if (process.env.SNELHEID_BOUW !== "0") execFileSync("node", [NEXT, "build"], { stdio: "inherit", env });
const server = spawn("node", [NEXT, "start", "-p", String(POORT)], { stdio: ["ignore", "ignore", "inherit"], env });
const uit = () => {
  server.kill();
  leeg.close();
  winkel.stop();
  rmSync(werk, { recursive: true, force: true });
};
process.on("SIGINT", () => (uit(), process.exit(1)));
for (let i = 0; i < 60 && !(await fetch(`${SITE}/robots.txt`).catch(() => null)); i++) await new Promise((k) => setTimeout(k, 500));

/** Elke meting een verse browser met een leeg profiel, zoals PageSpeed Insights. Wat er al in de browser staat komt van robots.txt. */
async function metBrowser<T>(mand: boolean, doe: (poort: number, ctx: Awaited<ReturnType<typeof chromium.launchPersistentContext>>) => Promise<T>) {
  const poort = 9400 + Math.floor(Math.random() * 400);
  const profiel = mkdtempSync(join(werk, "profiel-"));
  const ctx = await chromium.launchPersistentContext(profiel, {
    channel: "chromium",
    args: [`--remote-debugging-port=${poort}`, "--host-resolver-rules=MAP * 127.0.0.1:3292, EXCLUDE localhost, EXCLUDE 127.0.0.1", "--ignore-certificate-errors", "--no-proxy-server"],
  });
  try {
    if (mand) {
      await ctx.pages()[0].goto(`${SITE}/robots.txt`);
      await ctx.pages()[0].evaluate((m) => localStorage.setItem("ss_cart_v1", m), JSON.stringify(MAND));
    }
    return await doe(poort, ctx);
  } finally {
    await ctx.close();
    rmSync(profiel, { recursive: true, force: true });
  }
}

/** Zoals het eerste bezoek van de dag: de beelden worden gemaakt en staan daarna klaar, net als op het netwerk van Vercel. */
const opwarmen = (pad: string, mand: boolean) =>
  metBrowser(mand, async (_, ctx) => {
    for (const [breed, hoog, dichtheid] of [[412, 823, 1.75], [1350, 940, 1]]) {
      const p = await ctx.newPage();
      const cdp = await ctx.newCDPSession(p);
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: breed, height: hoog, deviceScaleFactor: dichtheid, mobile: breed < 800 });
      await p.goto(SITE + pad, { waitUntil: "networkidle", timeout: 120_000 }).catch((e: Error) => console.error(`opwarmen ${pad}: ${e.message.split("\n")[0]}`));
      await p.close();
    }
  });

/** Aandeel van de processor dat nu door iets anders wordt gebruikt. Alleen op Linux; elders telt het als rustig. */
async function bezet() {
  const lees = () => (existsSync("/proc/stat") ? readFileSync("/proc/stat", "utf8").split("\n")[0].split(/\s+/).slice(1).map(Number) : [0, 0, 0, 1]);
  const a = lees();
  await new Promise((k) => setTimeout(k, 1000));
  const b = lees().map((n, i) => n - a[i]);
  const totaal = b.reduce((n, x) => n + x, 0);
  return totaal ? 1 - (b[3] + (b[4] ?? 0)) / totaal : 0;
}
/** Wacht tot de computer rustig is, hoogstens vijf minuten: een bouw of test ernaast maakt van 100 zo 90. */
async function rust() {
  for (let i = 0; i < 300 && (await bezet()) > 0.1; i++);
}

const gevraagd = process.argv.slice(2);
const kaart = [...(await (await fetch(`${SITE}/sitemap.xml`)).text()).matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname);
const o = DEMO ? null : ((await (await fetch("http://127.0.0.1:3293/bestelling", { method: "POST", body: "{}" })).json()) as Bestelling);
const besloten: [string, string][] = [["/afrekenen (lege mand)", "/afrekenen"], [MET_MAND, "/afrekenen"], ["/account (inloggen)", "/account"], ["/bestelling", o ? `/bestelling/${o.id}?key=${o.key}&munt=SRD` : "/bestelling/1?demo=open"], ["/betalen", o ? `/betalen/${o.id}?code=${o.code}` : "/betalen/1?demo=open"]];
const alles = [...kaart.map((p): [string, string] => [p, p]), ...besloten].filter(([naam]) => !gevraagd.length || gevraagd.includes(naam) || gevraagd.includes(naam.split(" ")[0]));

const begonnen = new Date();
const COMMIT = execFileSync("git", ["rev-parse", "--short", "HEAD"]).toString().trim() + (execFileSync("git", ["status", "--porcelain", "src", "public", "next.config.ts"]).length ? " met wijzigingen" : "");
const drukte: number[] = [];
const snelheden: number[] = [];
const rijen: Rij[] = [];
const bewaar = () =>
  schrijf(MAP, NAAM, [
    `Gemeten op ${begonnen.toISOString().slice(0, 16).replace("T", " ")} UTC, commit ${COMMIT}, ${DEMO ? "demo" : "buiten de demo tegen de nagebootste winkel, indexeren aan"}, ${KEER} keer per pagina en vorm.`,
    `Lighthouse ${JSON.parse(readFileSync("node_modules/lighthouse/package.json", "utf8")).version}, standaard instellingen: mobiel is nagebootste trage 4G (1,6 Mbps, 150 ms) en een 4 keer vertraagde processor; desktop is 10 Mbps, 40 ms.`,
    `Lokaal: next start over HTTP/1.1 met gzip. Op Vercel is dat HTTP/2 of 3 met Brotli en een netwerk dichtbij de bezoeker.`,
    `Computer: ${cpus().length} kernen, benchmarkIndex ${Math.min(...snelheden)} tot ${Math.max(...snelheden)}, drukte (load) ${Math.min(...drukte).toFixed(1)} tot ${Math.max(...drukte).toFixed(1)}.`,
  ], rijen);

let onder: Rij[] = [];
try {
  for (const [pagina, pad] of alles) {
    const mand = pagina === MET_MAND;
    await opwarmen(pad, mand);
    for (const vorm of VORMEN) {
      const rij: Rij = { pagina, vorm, metingen: [], noindex: DEMO || !kaart.includes(pagina) };
      for (let i = 0; i < KEER; i++) {
        try {
          await rust();
          const lhr = await metBrowser(mand, async (port) => (await lighthouse(SITE + pad, { port, logLevel: "error", output: "json", disableStorageReset: mand }, vorm === "desktop" ? desktopConfig : undefined))!.lhr);
          rij.metingen.push(lees(lhr));
          snelheden.push(Math.round(lhr.environment.benchmarkIndex));
          drukte.push(loadavg()[0]);
          if (process.env.SNELHEID_LHR) {
            mkdirSync(process.env.SNELHEID_LHR, { recursive: true });
            writeFileSync(`${process.env.SNELHEID_LHR}${pagina.replace(/[^a-z0-9-]+/gi, "_")}-${vorm}-${i}.json`, JSON.stringify(lhr));
          }
        } catch (e) {
          rij.fout = (e as Error).message;
          console.error(`${pagina} ${vorm}: ${rij.fout}`);
        }
      }
      rijen.push(rij);
      console.log(`${pagina} ${vorm}: ${rij.metingen.map((m) => m.scores.join("/")).join("  ")}`);
      onder = bewaar();
    }
  }
} finally {
  uit();
}
console.log(`\nUitslag: ${MAP}${NAAM}.md`);
process.exit(onder.length || rijen.some((r) => r.metingen.length < KEER) ? 1 : 0);
