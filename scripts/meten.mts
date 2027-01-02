// Bewijst dat meetscripts alleen in de zone (winkel) laden: bouwt de site buiten de demo met nepnummers en draait
// tests/e2e/zones.spec.ts met METEN=1. Gebruik: npm run test:meten. Er gaat niets naar Meta, Google of Hotjar: de test
// houdt die verzoeken tegen. Daarna staat er een bouw zonder demo in .next; bouw opnieuw voor je verder kijkt.
import { spawn } from "node:child_process";
import { createServer } from "node:http";

// Zonder koers van de winkel is afrekenen dicht en staan de prijzen in de ingebouwde koers: dus een nepwinkel die er een geeft.
const winkel = createServer((req, res) => {
  const koers = req.url === "/wp-json/sleepstore/v1/rates";
  res.writeHead(koers ? 200 : 404, { "Content-Type": "application/json" }).end(JSON.stringify(koers ? { srd: 39, eur: 0.92 } : {}));
}).listen(3211, "127.0.0.1");

const env = {
  ...process.env,
  METEN: "1",
  DEMO_MODE: "false",
  VERCEL_ENV: "",
  IMAGES_UNOPTIMIZED: "1",
  WOOCOMMERCE_URL: "http://127.0.0.1:3211",
  NEXT_PUBLIC_META_PIXEL_ID: "100000000000000",
  NEXT_PUBLIC_GA_ID: "G-TEST00000",
  NEXT_PUBLIC_HOTJAR_ID: "1000000",
};
const draai = (...args: string[]) => new Promise<number>((klaar) => spawn("npx", args, { stdio: "inherit", env }).on("exit", (code) => klaar(code ?? 1)));

process.exitCode = (await draai("next", "build")) || (await draai("playwright", "test", "zones"));
winkel.close();
