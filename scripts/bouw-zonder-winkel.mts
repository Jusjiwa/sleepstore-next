// Bewijst dat een bouw buiten de demo slaagt als de winkel niet antwoordt, en dat afrekenen dan dicht is in plaats van te rekenen met
// een verzonnen koers. Gebruik: npm run test:bouw. Daarna staat er een bouw zonder demo in .next; bouw opnieuw voor je verder kijkt.
// Kijkt ook of de scripts voor de browser licht blijven: zie docs/structuur.md, "Snelheid".
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";

const PORT = process.env.E2E_PORT ?? "3214";
const env = {
  ...process.env,
  DEMO_MODE: "false",
  LIVE_CHECKOUT_ENABLED: "true",
  VERCEL_ENV: "production",
  IMAGES_UNOPTIMIZED: "1",
  // Poort 9 op deze computer: er luistert niemand, dus elk verzoek mislukt meteen. Er gaat niets naar buiten.
  WOOCOMMERCE_URL: "https://127.0.0.1:9",
  WOOCOMMERCE_CONSUMER_KEY: "ck_test",
  WOOCOMMERCE_CONSUMER_SECRET: "cs_test",
  SLEEPSTORE_CORE_SECRET: "x".repeat(40),
  SESSION_SECRET: "y".repeat(40),
  PORT,
};
const bouw = await new Promise<number>((klaar) => spawn("npx", ["next", "build"], { stdio: "inherit", env }).on("exit", (code) => klaar(code ?? 1)));
if (bouw !== 0) {
  console.error("MISLUKT: de bouw stopt als de winkel niet antwoordt.");
  process.exit(1);
}

// Staat er al een server op deze poort, dan zouden we die testen in plaats van deze bouw.
if (await fetch(`http://127.0.0.1:${PORT}`).then(() => true, () => false)) {
  console.error(`MISLUKT: er draait al iets op poort ${PORT}. Kies een andere met E2E_PORT.`);
  process.exit(1);
}
const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start"], { stdio: "ignore", env });
const fouten: string[] = [];
const scripts = readdirSync(".next/static/chunks").filter((f) => f.endsWith(".js")).map((f) => [`static/chunks/${f}`, readFileSync(`.next/static/chunks/${f}`, "utf8")]);
// Een onderdeel voor de browser dat een waarde uit een bestand met zod haalt, neemt heel zod mee (32 kB gezipt op elke productpagina).
for (const [naam, code] of scripts) if (code.includes("invalid_union")) fouten.push(`zod zit in een script voor de browser: ${naam}`);
const { rootMainFiles } = JSON.parse(readFileSync(".next/build-manifest.json", "utf8")) as { rootMainFiles: string[] };
for (const [naam, code] of scripts) if (rootMainFiles.includes(naam) && !code.startsWith("//# allFunctionsCalledOnLoad")) fouten.push(`${naam} mist de regel uit next.config.ts (leesMeteen)`);
try {
  const basis = `http://127.0.0.1:${PORT}`;
  const haal = async (pad: string, init?: RequestInit) => {
    for (let i = 0; ; i++) {
      try {
        return await fetch(basis + pad, init);
      } catch (e) {
        if (i === 60) throw e;
        await new Promise((r) => setTimeout(r, 500));
      }
    }
  };
  let startToken: string | undefined;
  for (const pad of ["/", "/product/hoeslaken-jersey-wit", "/lakensets", "/veelgestelde-vragen", "/afrekenen"]) {
    const res = await haal(pad);
    if (res.status !== 200) fouten.push(`${pad} geeft ${res.status}`);
    // Zoals de browser: het bewijs van de afrekenpagina gaat mee, en pas na drie seconden (tegen robots).
    const html = await res.text();
    startToken = /startToken\\?":\\?"([^"\\]+)/.exec(html)?.[1];
    // Zonder winkel is de voorraad onbekend: dan belooft de homepage niets.
    if (pad === "/" && (html.includes("is terug") || !/<h1[^>]*>(<[^>]+>)*Memory\sFoam Pillow</.test(html))) fouten.push("de homepage zegt dat het kussen er is, of mist de gewone titel");
  }
  if (!startToken) fouten.push("/afrekenen geeft geen startToken");
  await new Promise((r) => setTimeout(r, 3_200));
  const bestelling = {
    checkoutId: crypto.randomUUID(),
    lines: [{ productId: 7431, variationId: 7434, qty: 1 }],
    customer: { firstName: "Test", lastName: "Test", phone: "+597 8123456", email: "test@example.com" },
    fulfilment: { method: "pickup" },
    expectedTotalCents: 2500,
    consent: "unset",
    elapsedMs: 9000,
    startToken,
  };
  const res = await haal("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json", Origin: basis }, body: JSON.stringify(bestelling) });
  const antwoord = (await res.json()) as { ok: boolean; code?: string };
  if (res.status !== 503 || antwoord.ok || antwoord.code !== "unavailable") fouten.push(`bestellen geeft ${res.status} ${JSON.stringify(antwoord)}`);
} catch (e) {
  fouten.push(e instanceof Error ? e.message : "onbekend");
} finally {
  site.kill();
}
for (const f of fouten) console.error(`MISLUKT: ${f}`);
if (!fouten.length) console.log("Goed: de bouw slaagt zonder winkel, de pagina's werken en er is niets te bestellen.");
process.exit(fouten.length ? 1 : 0);
