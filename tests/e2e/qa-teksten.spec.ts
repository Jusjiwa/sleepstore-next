// Teksten op elke pagina: regels uit de ontwerpoverdracht (deel 3, 4 en 6) die nergens op de site gebroken mogen worden.
import { expect, test, type Page } from "@playwright/test";
import snapshot from "../../src/data/catalog-snapshot.json" with { type: "json" };
import { eigenAdres, KUSSEN, naarAfrekenen } from "./betaalreis";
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
  const centen = [3500, 4200, ...snapshot.products.flatMap((p) => [p.priceCents, ...p.variations.map((v) => v.priceCents)])];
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

test("de homepage zegt niet dat een kussen weer klaar ligt als het nog niet op voorraad is", async ({ page }) => {
  await page.goto("/");
  const kop = await page.locator("main").innerText();
  await page.goto("/product/cryotex-cooling-pillow");
  const nietOpVoorraad = await page.locator("main").getByText("Nog niet op voorraad").first().isVisible();
  expect(nietOpVoorraad && /ligt weer\s+klaar/.test(kop), "home belooft het kussen, de productpagina zegt: nog niet op voorraad").toBe(false);
});

for (const [width, height] of BREEDTES)
  test(`tekst minstens 16 bij afrekenen en betalen, ${width} breed (overdracht 3.7)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    const klein = () =>
      page.locator("main").first().evaluate((main) => {
        const loop = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
        const uit = new Set<string>();
        while (loop.nextNode()) {
          const e = loop.currentNode.parentElement!;
          const t = loop.currentNode.nodeValue!.trim();
          const maat = parseFloat(getComputedStyle(e).fontSize);
          if (t && e.getClientRects().length && e.getBoundingClientRect().width > 1 && maat < 16) uit.add(`${maat}: ${t.slice(0, 60)}`);
        }
        return [...uit];
      });
    await naarAfrekenen(page, [KUSSEN]);
    expect.soft(await klein(), "afrekenen").toEqual([]);
    await eigenAdres(page);
    await page.goto("/bestelling/1?demo=open&munt=SRD");
    await expect(page.getByText("11709898")).toBeVisible();
    expect.soft(await klein(), "betaalscherm").toEqual([]);
  });
