// Controles in een echte browser. Eerst "IMAGES_UNOPTIMIZED=1 npm run build", daarna "npm run test:e2e": die start zelf de productiebouw.
// Met die instelling laadt de browser de foto's rechtstreeks; zonder verbinding met de winkel blijven ze anders leeg.
import { defineConfig } from "@playwright/test";

// Draaien er meer werkmappen tegelijk, geef elk een eigen poort mee: E2E_PORT=3211 npm run test:e2e.
const PORT = Number(process.env.E2E_PORT) || 3210;

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  fullyParallel: true,
  workers: 3,
  reporter: "line",
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 1440, height: 900 }, locale: "nl-NL" },
  webServer: { command: `npx next start -p ${PORT}`, port: PORT, reuseExistingServer: true, env: { IMAGES_UNOPTIMIZED: "1" } },
});
