// Bouwt de site buiten de demo tegen een hele nagebootste winkel (tests/hulp/qa-winkel.ts) en draait daarop de tests die een echte
// bestelling, een echt betaalscherm en een echt account vragen: tests/e2e/qa-winkel.spec.ts. Daarna start hij
// de site nog een keer met bestellen dicht (tests/e2e/qa-dicht.spec.ts). Er gaat niets naar een echte winkel.
// Gebruik: node scripts/qa.mts [naam van een test]. Zonder opnieuw bouwen: QA_BOUW=0. Alleen de site laten draaien: QA_KIJK=1.
// Daarna staat er een bouw zonder demo in .next; bouw opnieuw voor je verder kijkt.
import { spawn } from "node:child_process";
import { QA_GEHEIM, startQaWinkel } from "../tests/hulp/qa-winkel.ts";

const POORT = process.env.E2E_PORT || "3213";
const WINKEL = Number(process.env.QA_WINKELPOORT) || 3298;
const STUUR = Number(process.env.QA_STUURPOORT) || 3297;
const winkel = await startQaWinkel(WINKEL, STUUR);

const env = {
  ...process.env,
  QA: "1",
  QA_STUUR: `http://127.0.0.1:${STUUR}`,
  E2E_PORT: POORT,
  PORT: POORT,
  DEMO_MODE: "false",
  LIVE_CHECKOUT_ENABLED: "true",
  VERCEL_ENV: "production",
  IMAGES_UNOPTIMIZED: "1",
  NODE_EXTRA_CA_CERTS: winkel.cert,
  WOOCOMMERCE_URL: `https://localhost:${WINKEL}`,
  WOOCOMMERCE_CONSUMER_KEY: "ck_test",
  WOOCOMMERCE_CONSUMER_SECRET: "cs_test",
  WOOCOMMERCE_WEBHOOK_SECRET: QA_GEHEIM,
  WOO_SHIPPING_ZONE_ID: "1",
  WOO_SHIPPING_METHOD_INSTANCE_ID: "2",
  SLEEPSTORE_CORE_SECRET: QA_GEHEIM,
  SESSION_SECRET: QA_GEHEIM,
  // Verzonnen nummers: zo is te testen waar er wel en niet gemeten wordt. De tests houden elk verzoek naar buiten tegen.
  NEXT_PUBLIC_META_PIXEL_ID: "10000000000000",
  NEXT_PUBLIC_GA_ID: "G-QATEST0000",
  NEXT_PUBLIC_HOTJAR_ID: "10000",
};
const draai = (args: string[], extra = {}) => new Promise<number>((klaar) => spawn("npx", args, { stdio: "inherit", env: { ...env, ...extra } }).on("exit", (code) => klaar(code ?? 1)));

process.exitCode = process.env.QA_BOUW === "0" ? 0 : await draai(["next", "build"]);
if (!process.exitCode) {
  // De winkel heeft één geheugen: de tests gaan dus na elkaar.
  const keuze = process.argv.slice(2);
  process.exitCode = process.env.QA_KIJK ? await draai(["next", "start", "-p", POORT]) : await draai(["playwright", "test", "qa-winkel", "--workers=1", ...keuze]);
  // Ook als hierboven iets mislukt: dan is in één keer te zien wat er allemaal mis is.
  if (!process.env.QA_KIJK && !keuze.length) process.exitCode = (await draai(["playwright", "test", "qa-dicht"], { QA: "dicht", LIVE_CHECKOUT_ENABLED: "false" })) || process.exitCode;
}
winkel.stop();
