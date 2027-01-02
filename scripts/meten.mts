// Bouwt de site buiten de demo, met nepnummers en een nepwinkel, en draait daarop met METEN=1:
// - tests/e2e/zones.spec.ts: meetscripts laden alleen in de zone (winkel);
// - tests/e2e/koers.spec.ts: elke prijs volgt de koers van de winkel, ook wat de browser zelf uitrekent.
// Gebruik: npm run test:meten, met E2E_PORT=... voor een eigen poort. Er gaat niets naar Meta, Google of Hotjar: de test houdt die
// verzoeken tegen. Daarna staat er een bouw zonder demo in .next; bouw opnieuw voor je verder kijkt.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

// Zonder koers van de winkel is afrekenen dicht en staan de prijzen in de ingebouwde koers: dus een nepwinkel die er een geeft. Met opzet
// niet de ingebouwde 39: zo valt elke prijs op die de koers van de winkel niet volgt.
const winkel = createServer((req, res) => {
  const koers = req.url === "/wp-json/sleepstore/v1/rates";
  res.writeHead(koers ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(koers ? { srd: 41, eur: 0.9 } : {}));
}).listen(0, "127.0.0.1");
await once(winkel, "listening");

const env = {
  ...process.env,
  METEN: "1",
  // Niet de poort van test:e2e: daar kan nog een demo draaien, en Playwright gebruikt een server die er al staat.
  E2E_PORT: process.env.E2E_PORT || "3212",
  DEMO_MODE: "false",
  VERCEL_ENV: "",
  IMAGES_UNOPTIMIZED: "1",
  WOOCOMMERCE_URL: `http://127.0.0.1:${(winkel.address() as AddressInfo).port}`,
  NEXT_PUBLIC_META_PIXEL_ID: "100000000000000",
  NEXT_PUBLIC_GA_ID: "G-TEST00000",
  NEXT_PUBLIC_HOTJAR_ID: "1000000",
};
const draai = (...args: string[]) => new Promise<number>((klaar) => spawn("npx", args, { stdio: "inherit", env }).on("exit", (code) => klaar(code ?? 1)));

process.exitCode = (await draai("next", "build")) || (await draai("playwright", "test", "zones", "koers"));
winkel.close();
