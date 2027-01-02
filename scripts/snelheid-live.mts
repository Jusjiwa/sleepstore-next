// Haalt adressen door PageSpeed Insights van Google en schrijft dezelfde tabel als scripts/snelheid.mts. Gebruik:
//   PAGESPEED_API_KEY=... npm run test:snelheid-live -- https://adres.nl             elke pagina uit de sitemap, plus /afrekenen en /account
//   PAGESPEED_API_KEY=... npm run test:snelheid-live -- https://adres.nl/contact ... alleen deze pagina's
// Zonder sleutel weigert Google elk verzoek (gratis sleutel: docs/structuur.md, "Snelheid"). Google moet het adres zonder inloggen kunnen
// openen: een Preview achter de inlog van Vercel geeft de inlogpagina van Vercel, en daar stopt dit script dan op.
// SNELHEID_KEER=3 metingen per pagina en vorm, SNELHEID_NAAM=..., SNELHEID_MAP=.../ waar de uitslag komt.
import { lees, schrijf, type Rij, type Vorm } from "./hulp/lighthouse.mts";

const SLEUTEL = process.env.PAGESPEED_API_KEY;
const KEER = Number(process.env.SNELHEID_KEER) || 3;
const MAP = process.env.SNELHEID_MAP || ".snelheid/";
const NAAM = process.env.SNELHEID_NAAM || `${new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")}-live`;
const gevraagd = process.argv.slice(2).map((a) => new URL(a));
if (!gevraagd.length) throw new Error("Geef een adres mee, bijvoorbeeld: npm run test:snelheid-live -- https://adres.nl");
if (!SLEUTEL) throw new Error("PAGESPEED_API_KEY ontbreekt: zonder sleutel geeft Google 429 op elk verzoek.");

const basis = gevraagd[0].origin;
let paden = gevraagd;
if (gevraagd.length === 1 && gevraagd[0].pathname === "/") {
  const kaart = await fetch(`${basis}/sitemap.xml`, { redirect: "manual" });
  if (kaart.status !== 200) throw new Error(`${basis}/sitemap.xml geeft ${kaart.status}. Staat het adres nog achter een inlog?`);
  // De sitemap noemt het uiteindelijke adres van de winkel; hier meten we hetzelfde pad op het gevraagde adres.
  const uitKaart = [...(await kaart.text()).matchAll(/<loc>([^<]+)/g)].map((m) => new URL(m[1]).pathname);
  paden = [...uitKaart, "/afrekenen", "/account"].map((p) => new URL(p, basis));
}

async function meet(adres: string, vorm: Vorm) {
  const vraag = new URLSearchParams({ url: adres, strategy: vorm === "desktop" ? "desktop" : "mobile", locale: "nl", key: SLEUTEL! });
  for (const c of ["performance", "accessibility", "best-practices", "seo"]) vraag.append("category", c);
  for (let poging = 1; ; poging++) {
    const r = await fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${vraag}`, { signal: AbortSignal.timeout(180_000) }).catch((e: Error) => e);
    const uit = r instanceof Error ? { error: { message: r.message } } : ((await r.json().catch(() => ({}))) as { lighthouseResult?: { finalDisplayedUrl: string; fetchTime: string }; error?: { message: string } });
    if (uit.lighthouseResult) {
      if (new URL(uit.lighthouseResult.finalDisplayedUrl).host !== new URL(adres).host) throw new Error(`${adres} stuurt door naar ${new URL(uit.lighthouseResult.finalDisplayedUrl).host}: staat hij achter een inlog?`);
      return uit.lighthouseResult;
    }
    if (poging === 3) throw new Error((uit.error?.message ?? "geen antwoord").split("\n")[0].replaceAll(SLEUTEL!, "..."));
    await new Promise((k) => setTimeout(k, 15_000));
  }
}

const rijen: Rij[] = [];
let onder: Rij[] = [];
for (const url of paden) {
  const pagina = url.pathname + url.search;
  // Dezelfde vraag aan de pagina zelf: staat hij op noindex, dan kan SEO geen 100 zijn.
  const kaal = await fetch(url).then(async (r) => `${r.headers.get("x-robots-tag")} ${/<meta name="robots"[^>]*>/.exec(await r.text())?.[0]}`, () => "");
  for (const vorm of ["mobiel", "desktop"] as Vorm[]) {
    const rij: Rij = { pagina, vorm, metingen: [], noindex: kaal.includes("noindex") };
    const tijden = new Set<string>();
    for (let i = 0; i < KEER; i++) {
      try {
        // Google geeft binnen ongeveer een halve minuut dezelfde uitslag nog eens: die telt niet als nieuwe meting.
        let lhr = await meet(url.href, vorm);
        for (let n = 0; tijden.has(lhr.fetchTime) && n < 4; n++) {
          await new Promise((k) => setTimeout(k, 15_000));
          lhr = await meet(url.href, vorm);
        }
        if (tijden.has(lhr.fetchTime)) break;
        tijden.add(lhr.fetchTime);
        rij.metingen.push(lees(lhr));
      } catch (e) {
        rij.fout = (e as Error).message;
        console.error(`${pagina} ${vorm}: ${rij.fout}`);
      }
    }
    rijen.push(rij);
    console.log(`${pagina} ${vorm}: ${rij.metingen.map((m) => m.scores.join("/")).join("  ")}`);
    onder = schrijf(MAP, NAAM, [`PageSpeed Insights op ${basis}, ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC, hoogstens ${KEER} metingen per pagina en vorm.`], rijen);
  }
}
console.log(`\nUitslag: ${MAP}${NAAM}.md`);
process.exit(onder.length || rijen.some((r) => !r.metingen.length) ? 1 : 0);
