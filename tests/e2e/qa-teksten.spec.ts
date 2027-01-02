// Teksten op elke pagina: regels uit de ontwerpoverdracht (deel 3, 4 en 6) die nergens op de site gebroken mogen worden.
import { expect, test, type Page } from "@playwright/test";
import snapshot from "../../src/data/catalog-snapshot.json" with { type: "json" };
import { metDemoprijzen } from "../../src/config/demoprijzen";
import type { Product } from "../../src/lib/catalog/types";
import { bestelknop, eigenAdres, KUSSEN, naarAfrekenen } from "./betaalreis";
import { BREEDTES, PRIVE, WINKEL } from "./qa-paginas";

/** Alles wat een klant of een zoekmachine leest: in de pagina, in alt en aria-label, en in de gegevens voor delen en zoeken. */
const lees = (page: Page) =>
  page.evaluate(() => {
    const loop = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const uit: string[] = [document.title];
    while (loop.nextNode()) {
      const tekst = loop.currentNode.nodeValue?.trim();
      if (tekst && !loop.currentNode.parentElement?.closest("script,style,noscript")) uit.push(tekst);
    }
    for (const e of document.querySelectorAll("[alt],[aria-label],[title],[placeholder]")) for (const a of ["alt", "aria-label", "title", "placeholder"]) if (e.getAttribute(a)) uit.push(e.getAttribute(a)!);
    for (const e of document.querySelectorAll("meta[name=description],meta[property^='og:']")) uit.push((e as HTMLMetaElement).content);
    return uit;
  });
const ld = (page: Page) => page.locator("script[type='application/ld+json']").allTextContents();

async function alleAdressen(page: Page) {
  const kaart = await (await page.request.get("/sitemap.xml")).text();
  return [...new Set([...[...WINKEL, ...PRIVE].map(([, pad]) => pad), ...[...kaart.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)/g)].map((m) => m[1] || "/")])];
}

test("geen verboden namen, gedachtestreepjes, vanafprijzen, dollarcenten of sterren, op elke pagina", async ({ page }) => {
  test.setTimeout(180_000);
  const adressen = await alleAdressen(page);
  expect(adressen.length).toBeGreaterThan(40);
  for (const pad of adressen) {
    await page.goto(pad);
    const tekst = (await lees(page)).join("\n");
    expect.soft(tekst, pad).not.toMatch(/prima ?vera|dreamhouse|eigen merk/i);
    // De kortingspil noemt alleen het bedrag.
    expect.soft(tekst, pad).not.toMatch(/bespaar SRD|korting \(/i);
    expect.soft(tekst, pad).not.toMatch(/[\u2013\u2014]/);
    expect.soft(tekst, pad).not.toMatch(/(vanaf|v\.a\.)\s*(SRD|\$|€)\s*\d/i);
    expect.soft(tekst, pad).not.toMatch(/\$\s?\d+[.,]\d\d\b/);
    expect.soft((await ld(page)).join("\n"), pad).not.toMatch(/aggregateRating|reviewRating|"Review"/);
  }
});

test("alleen klantenservice@sleepstore.sr als mailadres (overdracht 6.4)", async ({ page }) => {
  for (const pad of ["/", "/contact", "/veelgestelde-vragen", "/algemene-voorwaarden", "/privacybeleid"]) {
    await page.goto(pad);
    const adressen = new Set((await lees(page)).join("\n").match(/[\w.]+@sleepstore\.\w+/g));
    expect.soft([...adressen], pad).toEqual(["klantenservice@sleepstore.sr"]);
  }
});

test("prijzen kloppen met de catalogus: kaart alleen SRD, product met dollars erbij", async ({ page }) => {
  test.setTimeout(120_000);
  // De sierkussens staan nog niet in de winkel: $35 en $42 komen uit de overdracht (4.4).
  const centen = [3500, 4200, ...metDemoprijzen(snapshot.products as unknown as Product[]).flatMap((p) => [p.priceCents, ...p.variations.map((v) => v.priceCents)])];
  const srd = [...new Set(centen.map((c) => Math.round((c / 100) * 39)))];
  for (const pad of ["/", "/hoofdkussens", "/lakensets", "/dekbedden", "/hoeslakens", "/dekbedovertrekken", "/kussenslopen", "/zoeken?q=kussen"]) {
    await page.goto(pad);
    const kaart = page.locator("main li:has(a[href^='/product/'])");
    await expect(kaart.first(), pad).toBeVisible();
    const kaarten = await kaart.evaluateAll((v) => v.map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ")));
    for (const tekst of kaarten) {
      expect.soft(tekst, pad).not.toContain("$");
      for (const bedrag of tekst.match(/\b\d{1,2}\.\d{3}\b/g) ?? []) expect.soft(srd, `${pad}: ${tekst}`).toContain(Number(bedrag.replace(".", "")));
    }
  }
  let gezien = 0;
  for (const p of snapshot.products) {
    const r = await page.goto(`/product/${p.slug}`);
    if (r?.status() !== 200 || !page.url().endsWith(p.slug)) continue;
    const tekst = (await page.locator("main").innerText()).replace(/\s+/g, " ");
    for (const [, s, d] of tekst.matchAll(/(\d{1,2}\.\d{3}|\b\d{3}) (?:· )?\(?\$(\d+)\)?/g)) {
      gezien++;
      expect.soft(Number(s.replace(".", "")), `${p.slug}: SRD ${s} bij $${d}`).toBe(Math.round(Number(d) * 39));
    }
  }
  expect(gezien).toBeGreaterThan(20);
});

// Of de homepage iets belooft wat er niet is, hangt af van de winkel van vandaag en is een besluit van de eigenaar: zie npm run test:livegang.

/**
 * De overdracht (3.7) vraagt 16 bij afrekenen en betalen, maar het goedgekeurde ontwerp in Paper tekent kleine regels daar op 14.
 * Besluit van de Overseer (2 januari 2027, QA bevinding 8): Paper gaat voor. Niets is kleiner dan 14, en wat hieronder staat is altijd
 * minstens 16: wat de klant invult, kiest, overneemt of moet doen.
 */
const AFREKENEN_16 = ["Afrekenen", "Je bestelling", "Hotel Verenkussen", "Totaal", "Ophalen in de winkel", "Bezorging op zaterdag", "Online overboeken", "Betalen in de winkel", "Je gegevens", "Voornaam", "Achternaam", "Telefoonnummer", "E-mailadres", "Straat en huisnummer", "SRD 1.872", "19 recensies", "Controleer de gemarkeerde velden.", /^Bestell/];
const BETALEN_16 = ["Je bestelling is ontvangen, maar nog niet betaald.", /^Bestelnummer #/, "1. Maak het bedrag over", "11709898", "SleepStore N.V.", /^Bestelling [A-Z\d]+$/, /^Zet altijd/, "Kopieer", "2. Stuur je betaalbewijs", "Kies een bestand", "Stuur betaalbewijs via WhatsApp", "3. Wij bevestigen je bestelling", "Totaal"];

for (const [width, height] of BREEDTES)
  test(`tekst nooit onder 14 en het belangrijke minstens 16 bij afrekenen en betalen, ${width} breed`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    /** Elke zichtbare tekst in <main> met zijn grootte, ook wat in een veld staat. */
    const teksten = () =>
      page.locator("main").first().evaluate((main) => {
        const zichtbaar = (e: Element) => e.getClientRects().length > 0 && e.getBoundingClientRect().width > 1;
        const maat = (e: Element) => parseFloat(getComputedStyle(e).fontSize);
        const loop = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        const uit: { tekst: string; maat: number }[] = [...main.querySelectorAll("input:not([type=radio],[type=checkbox],[type=file]), select")].filter(zichtbaar).map((e) => ({ tekst: "veld", maat: maat(e) }));
        while (loop.nextNode()) {
          const e = loop.currentNode.parentElement!;
          const tekst = loop.currentNode.nodeValue!.trim();
          if (tekst && !e.closest("noscript,style") && zichtbaar(e)) uit.push({ tekst, maat: maat(e) });
        }
        return uit;
      });
    const controleer = async (naam: string, groot: (string | RegExp)[]) => {
      const alles = await teksten();
      if (process.env.TEKST_UIT) (await import("node:fs")).appendFileSync(process.env.TEKST_UIT, `${[...new Set(alles.filter((t) => t.maat < 16).map((t) => `${width}\t${naam}\t${t.maat}\t${t.tekst}`))].join("\n")}\n`);
      expect.soft(alles.filter((t) => t.maat < 14), naam).toEqual([]);
      for (const wat of ["veld", ...groot]) {
        const raak = alles.filter((t) => (typeof wat === "string" ? t.tekst === wat : wat.test(t.tekst)));
        if (wat !== "veld") expect.soft(raak.length, `${naam}: ${wat} staat er`).toBeGreaterThan(0);
        expect.soft(raak.filter((t) => t.maat < 16), `${naam}: ${wat}`).toEqual([]);
      }
    };
    await naarAfrekenen(page, [KUSSEN]);
    await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
    await bestelknop(page).click();
    await expect(page.getByText("Controleer de gemarkeerde velden.")).toBeVisible();
    await controleer("afrekenen", AFREKENEN_16);
    await eigenAdres(page);
    await page.goto("/bestelling/1?demo=open&munt=SRD");
    await expect(page.getByText("11709898")).toBeVisible();
    await controleer("betaalscherm", BETALEN_16);
  });
