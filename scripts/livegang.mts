// Mag de winkel open? Alles waar de eigenaar over beslist en wat geen fout in de code is: wat er op voorraad is, wat iets kost, welke
// datum er onder een tekst staat en wat er in de hosting is ingesteld. Kijkt naar de winkel van dit moment (openbare Store API, alleen
// lezen). Rood is geen kapotte bouw maar een lijst van wat nog moet. Gebruik: npm run test:livegang.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// De inhoud van de site gebruikt "@/…" en importeert zonder extensie; Node kent dat niet.
registerHooks({
  resolve(wat, context, verder) {
    const eigen = wat.startsWith("@/") ? new URL(`../src/${wat.slice(2)}`, import.meta.url).href : wat;
    try {
      return verder(eigen, context);
    } catch (e) {
      if (/\.\w+$/.test(eigen) || !/^[./]|^file:/.test(eigen)) throw e;
      return verder(`${eigen}.ts`, context);
    }
  },
});
// Wat al in de omgeving staat wint van wat in het bestand staat.
for (const bestand of [".env.local", ".env"]) if (existsSync(bestand)) process.loadEnvFile(bestand);
const { HERO } = await import("../src/lib/view/home.ts");
const { PRIVACY_BIJGEWERKT } = await import("../src/content/privacybeleid.ts");
const { VOORWAARDEN_BIJGEWERKT } = await import("../src/content/voorwaarden.ts");
/** Dezelfde prijzen als de demo laat zien. */
const { KUSSENPRIJZEN } = await import("../src/config/demoprijzen.ts");

/** Het beleid van de oude winkel. De nieuwe site doet meer met gegevens (meten, WhatsApp, spaarpunten), dus er hoort een nieuwere versie. */
const OUD_BELEID = "26 juli 2024";
/** Zonder deze waarden is er geen echte bestelling en geen account; zie .env.example. */
const NODIG = ["WOOCOMMERCE_URL", "WOOCOMMERCE_CONSUMER_KEY", "WOOCOMMERCE_CONSUMER_SECRET", "WOO_SHIPPING_ZONE_ID", "WOO_SHIPPING_METHOD_INSTANCE_ID", "SLEEPSTORE_CORE_SECRET", "SESSION_SECRET"];

const winkel = (process.env.WOOCOMMERCE_URL || "https://sleepstore.sr").replace(/\/$/, "");
interface Product {
  name: string;
  prices: { price: string; regular_price: string; currency_minor_unit: number };
  variations: { id: number; attributes: { value: string }[] }[];
  is_in_stock: boolean;
  is_on_backorder: boolean;
}
async function lees<T>(pad: string): Promise<T> {
  const r = await fetch(`${winkel}/wp-json/wc/store/v1/products${pad}`, { signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`de winkel antwoordt met ${r.status}`);
  return (await r.json()) as T;
}
async function product(slug: string): Promise<Product> {
  const [p] = await lees<Product[]>(`?slug=${slug}`);
  if (!p) throw new Error(`${slug} staat niet in de winkel`);
  return p;
}
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const datum = (tekst: string) => {
  const [dag, maand, jaar] = tekst.split(" ");
  return Date.UTC(Number(jaar), MAANDEN.indexOf(maand), Number(dag));
};

/** Geeft null als het goed is, anders wat er nog moet. */
type Controle = [naam: string, kijk: () => Promise<string | null> | string | null];
const controles: Controle[] = [
  [
    "De homepage belooft niets wat er niet is",
    async () => {
      const p = await product(HERO.knop.href.split("/").pop()!);
      return p.is_in_stock && !p.is_on_backorder ? null : `bovenaan staat "${HERO.tekst.split(".")[0]}.", maar ${p.name} is ${p.is_on_backorder ? "nog niet op voorraad" : "uitverkocht"}`;
    },
  ],
  ...KUSSENPRIJZEN.flatMap(({ slug, varianten }) =>
    varianten.map(({ id, aantal, usd }): Controle => [
      `${slug}, ${aantal} ${aantal === 1 ? "kussen" : "kussens"} (variant ${id}) kost $${usd}, zonder actieprijs`,
      async () => {
        const { price, regular_price, currency_minor_unit } = (await lees<Product>(`/${id}`)).prices;
        const [nu, gewoon] = [price, regular_price].map((b) => Number(b) / 10 ** currency_minor_unit);
        if (nu === usd && gewoon === usd) return null;
        return `in de winkel is de gewone prijs $${gewoon}${nu === gewoon ? "" : ` en de actieprijs $${nu}`}`;
      },
    ]),
  ),
  [
    "Memory Foam is niet per 4 te koop",
    async () => {
      const vier = (await product("cryotex-cooling-pillow")).variations.filter((v) => v.attributes.some((a) => /^4\D/.test(a.value)));
      return vier.length ? `in de winkel staat nog een variant met 4 kussens (${vier.map((v) => v.id).join(", ")}); de site toont hem niet` : null;
    },
  ],
  ["Het privacybeleid hoort bij de nieuwe site", () => (datum(PRIVACY_BIJGEWERKT) > datum(OUD_BELEID) ? null : `de tekst is nog die van ${PRIVACY_BIJGEWERKT} (src/content/privacybeleid.ts)`)],
  ["De algemene voorwaarden hebben een datum", () => (VOORWAARDEN_BIJGEWERKT ? null : "vul VOORWAARDEN_BIJGEWERKT in (src/content/voorwaarden.ts)")],
  ["De demo staat uit", () => (process.env.DEMO_MODE === "false" ? null : "zet DEMO_MODE op false")],
  ["Zoekmachines mogen de site opnemen", () => (process.env.NEXT_PUBLIC_ALLOW_INDEXING === "true" ? null : "zet NEXT_PUBLIC_ALLOW_INDEXING op true")],
  ["Echt bestellen staat aan", () => (process.env.LIVE_CHECKOUT_ENABLED === "true" ? null : "zet LIVE_CHECKOUT_ENABLED op true, na akkoord van de eigenaar")],
  [
    "De winkel is aangesloten",
    () => {
      const mist = NODIG.filter((n) => !process.env[n]);
      return mist.length ? `nog leeg: ${mist.join(", ")}` : null;
    },
  ],
];

let mis = 0;
for (const [naam, kijk] of controles) {
  const fout = await Promise.resolve()
    .then(kijk)
    .catch((e: Error) => `niet te controleren: ${e.message}`);
  if (fout) mis++;
  console.log(`${fout ? "NOG NIET" : "goed    "}  ${naam}${fout ? `: ${fout}` : ""}`);
}
console.log(mis ? `\n${mis} van ${controles.length} moet nog voor de winkel open kan.` : "\nAlles klaar.");
process.exitCode = mis ? 1 : 0;
