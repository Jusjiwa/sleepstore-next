// Bouwt de site buiten de demo, met nepnummers en een nepwinkel, en draait daarop met METEN=1:
// - tests/e2e/zones.spec.ts: meetscripts laden alleen in de zone (winkel);
// - tests/e2e/koers.spec.ts: elke prijs volgt de koers van de winkel, ook wat de browser zelf uitrekent.
// Gebruik: npm run test:meten, met E2E_PORT=... voor een eigen poort. Er gaat niets naar Meta, Google of Hotjar: de test houdt die
// verzoeken tegen. Daarna staat er een bouw zonder demo in .next; bouw opnieuw voor je verder kijkt.
import { spawn } from "node:child_process";
import { QA_GEHEIM, startQaWinkel } from "../tests/hulp/qa-winkel.ts";

// Zonder winkel is afrekenen dicht, en dan is er geen formulier om te meten: dus de nagebootste winkel van de QA tests. De koers is met
// opzet niet de ingebouwde 39: zo valt elke prijs op die de koers van de winkel niet volgt. Voorraad geeft hij niet: dan mag er op de
// productpagina niets veranderen. Bestellen gebeurt niet echt, de tests vangen /api/checkout zelf op.
const WINKEL = Number(process.env.QA_WINKELPOORT) || 3296;
const STUUR = Number(process.env.QA_STUURPOORT) || 3295;
const winkel = await startQaWinkel(WINKEL, STUUR);
await fetch(`http://127.0.0.1:${STUUR}/zet`, { method: "POST", body: JSON.stringify({ koers: { srd: 41, eur: 0.9 }, uit: ["GET /stock"] }) });

const env = {
  ...process.env,
  METEN: "1",
  // Niet de poort van test:e2e: daar kan nog een demo draaien, en Playwright gebruikt een server die er al staat.
  E2E_PORT: process.env.E2E_PORT || "3212",
  DEMO_MODE: "false",
  VERCEL_ENV: "",
  IMAGES_UNOPTIMIZED: "1",
  NODE_EXTRA_CA_CERTS: winkel.cert,
  WOOCOMMERCE_URL: `https://localhost:${WINKEL}`,
  WOOCOMMERCE_CONSUMER_KEY: "ck_test",
  WOOCOMMERCE_CONSUMER_SECRET: "cs_test",
  SLEEPSTORE_CORE_SECRET: QA_GEHEIM,
  LIVE_CHECKOUT_ENABLED: "true",
  NEXT_PUBLIC_META_PIXEL_ID: "100000000000000",
  NEXT_PUBLIC_GA_ID: "G-TEST00000",
  NEXT_PUBLIC_HOTJAR_ID: "1000000",
};
const draai = (...args: string[]) => new Promise<number>((klaar) => spawn("npx", args, { stdio: "inherit", env }).on("exit", (code) => klaar(code ?? 1)));

process.exitCode = (await draai("next", "build")) || (await draai("playwright", "test", "zones", "koers"));
winkel.stop();
