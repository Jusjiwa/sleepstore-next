// Het koopdeel zoals de eigenaar het op 2 januari 2027 vaststelde: voorraad onder de prijs, de aantaltegels met rondje, label en pil, de
// punten van Memory Foam en de kussenprijzen van de demo. De maten komen uit Paper.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const MEMORY = "/product/cryotex-cooling-pillow";
const SENSE = "/product/3d-sense-cotton-pillow";
const ORTHI = "/product/cryotex-orthiflex-pillow";
const VEREN = "/product/hotel-verenkussen";
const DEKBEDSET = "/product/deluxe-katoen-percale-dekbedset";
const JERSEY = "/product/hoeslaken-jersey-wit";

const vak = async (l: Locator) => (await l.boundingBox())!;
const onder = (b: { y: number; height: number }) => b.y + b.height;
const regelVan = (page: Page) => page.locator("main").getByText(/^(Op voorraad|Let op, bijna uitverkocht!|Nog niet op voorraad|Uitverkocht)$/).filter({ visible: true }).first();
const prijsVan = (page: Page) => page.locator("main h1").locator("xpath=following::*[@aria-live='polite'][1]/p[1]");
const knopVan = (page: Page) => page.locator("main").getByRole("button", { name: "In winkelmand" }).first();
const tegel = (page: Page, naam: string) => page.locator("label.keuzevak", { hasText: naam });

/** De winkel antwoordt dat alles van de pagina zo op voorraad is. */
async function open(page: Page, pad: string, stand?: { inStock: boolean; low: boolean }) {
  if (stand)
    await page.route("**/api/voorraad?*", async (r) => {
      const echt = await (await r.fetch()).json();
      const zet = (x: object) => ({ ...x, ...stand });
      await r.fulfill({ json: { ok: true, products: echt.products.map((p: { variations?: object[] }) => ({ ...zet(p), variations: p.variations?.map(zet) })) } });
    });
  const klaar = page.waitForResponse("**/api/voorraad?*");
  await page.goto(pad);
  await klaar;
  await page.evaluate(() => document.fonts.ready);
}

const TOESTANDEN = [
  ["Op voorraad", VEREN, { inStock: true, low: false }, "rgb(67, 125, 109)", "M20 6 9 17l-5-5"],
  ["Let op, bijna uitverkocht!", MEMORY, { inStock: true, low: true }, "rgb(145, 103, 47)", "M20 6 9 17l-5-5"],
  ["Nog niet op voorraad", MEMORY, { inStock: true, low: false }, "rgb(31, 28, 24)", null],
  ["Uitverkocht", MEMORY, { inStock: false, low: false }, "rgb(164, 42, 46)", "M18 6 6 18"],
] as const;

for (const width of [390, 1440])
  for (const [tekst, pad, stand, kleur, teken] of TOESTANDEN)
    test(`voorraadregel "${tekst}" staat 8 onder de prijs en 16 boven de punten, ${width} breed`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, pad, stand);
      const regel = regelVan(page);
      await expect(regel).toHaveText(tekst);
      await expect(regel).toHaveCSS("color", kleur);
      await expect(regel).toHaveCSS("font-weight", "600");
      await expect(regel).toHaveCSS("font-size", "14px");
      await expect(regel).toHaveCSS("column-gap", "6px");
      const [icoon, prijs, regelvak] = [await vak(regel.locator("svg")), await vak(prijsVan(page)), await vak(regel)];
      expect([icoon.width, icoon.height]).toEqual([12, 12]);
      if (teken) await expect(regel.locator("svg path").first()).toHaveAttribute("d", teken);
      expect(regelvak.y - onder(prijs)).toBeCloseTo(8, 0);
      expect(regelvak.height).toBe(20);
      const punten = page.locator("main h1").locator("xpath=following::ul[1]");
      expect((await vak(punten)).y - onder(regelvak)).toBeCloseTo(16, 0);
      // Nergens in het koopdeel nog een tweede keer, ook niet onder de keuze.
      await expect(page.locator("main").getByText(tekst, { exact: true }).filter({ visible: true })).toHaveCount(1);
      const laatste = pad === VEREN ? punten : page.locator("[data-keuze]").last();
      const actie = tekst === "Uitverkocht" ? page.getByText("Laat je WhatsApp nummer achter.") : knopVan(page);
      await expect(actie).toBeVisible();
      expect((await vak(actie)).y - onder(await vak(laatste))).toBeCloseTo(24, 0);
    });

test("dekbedset: eerst de voorraad, dan de regel over de slopen, dan de punten", async ({ page }) => {
  await open(page, DEKBEDSET);
  const [voorraad, slopen, punten] = [await vak(regelVan(page)), await vak(page.getByText("Inclusief kussenslopen", { exact: true })), await vak(page.locator("main h1").locator("xpath=following::ul[1]"))];
  expect(slopen.y - onder(voorraad)).toBeCloseTo(16, 0);
  expect(punten.y - onder(slopen)).toBeCloseTo(16, 0);
});

test("een uitverkochte kleur zet het kruisje onder de prijs, een andere kleur haalt het weg", async ({ page }) => {
  await page.goto(`${JERSEY}?kleur=bruin`);
  await expect(regelVan(page)).toHaveText("Uitverkocht");
  await expect(page.getByRole("button", { name: "Geef me een seintje" })).toBeVisible();
  await page.getByTitle("Paars").click();
  await expect(regelVan(page)).toHaveText("Op voorraad");
  await expect(knopVan(page)).toBeVisible();
});

const TEGELS: [string, string, [naam: string, prijs: string, rondje: string | null, pil: string | null, populair: boolean][]][] = [
  ["Memory Foam", MEMORY, [["1 kussen", "2.262 · $58", null, null, false], ["2 kussens", "4.056 · $104", "2×", "SRD 468 korting", true]]],
  ["3D Sense", SENSE, [["1 kussen", "1.872 · $48", null, null, false], ["2 kussens", "3.549 · $91", "2×", "SRD 195 korting", false], ["4 kussens", "6.747 · $173", "4×", "SRD 741 korting", true]]],
  ["OrthiFlex", ORTHI, [["1 kussen", "3.471 · $89", null, null, false], ["2 kussens", "6.942 · $178", "2×", null, true]]],
];

for (const [naam, pad, tegels] of TEGELS)
  for (const width of [360, 375, 390, 768, 1440])
    test(`aantaltegels van ${naam}, ${width} breed`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await open(page, pad);
      await expect(page.locator("label.keuzevak")).toHaveCount(tegels.length);
      let vorige: Awaited<ReturnType<typeof vak>> | null = null;
      for (const [toon, prijs, rondje, pil, populair] of tegels) {
        const t = tegel(page, toon);
        const b = await vak(t);
        expect(b.height).toBeGreaterThanOrEqual(72);
        if (vorige) expect(b.y - onder(vorige)).toBeCloseTo(16, 0);
        vorige = b;
        const bedrag = t.getByText(prijs, { exact: true });
        await expect(bedrag).toBeVisible();

        await expect(t.getByText(/^\d×$/)).toHaveCount(rondje ? 1 : 0);
        if (rondje) {
          const r = t.getByText(rondje, { exact: true });
          const rb = await vak(r);
          expect([rb.width, rb.height, rb.x - b.x, rb.y - b.y].map(Math.round)).toEqual([24, 24, 8, 8]);
          await expect(r).toHaveCSS("background-color", "rgb(31, 28, 24)");
        }

        await expect(t.getByText("Populair", { exact: true })).toHaveCount(populair ? 1 : 0);
        if (populair) {
          const label = t.getByText("Populair", { exact: true });
          const meet = async () => {
            const [l, n] = [await vak(label), await vak(t)];
            return [l.height, l.y + l.height / 2 - n.y, n.x + n.width - (l.x + l.width)].map(Math.round);
          };
          expect(await meet()).toEqual([20, 0, 24]);
          // Gekozen: het blauwe vinkje blijft er 8 vandaan.
          await t.click();
          expect(await meet()).toEqual([20, 0, 24]);
          const vinkje = await vak(t.locator("span", { has: page.locator("svg") }).last());
          const l = await vak(label);
          expect(Math.round(vinkje.x - (l.x + l.width))).toBe(8);
        }

        await expect(t.getByText(/korting|bespaar/i)).toHaveCount(pil ? 1 : 0);
        if (pil) {
          const p = t.getByText(pil, { exact: true });
          const [pb, bb] = [await vak(p), await vak(bedrag)];
          expect(b.x + b.width - (pb.x + pb.width)).toBeGreaterThanOrEqual(7.9);
          expect(pb.height).toBe(20);
          const ernaast = Math.abs(pb.y - bb.y) < 2;
          expect(ernaast, "de pil past achter de prijs").toBe(width >= 390);
          if (ernaast) expect(pb.x - (bb.x + bb.width)).toBeCloseTo(8, 0);
          else {
            expect(pb.y - onder(bb)).toBeCloseTo(4, 0);
            expect(pb.x).toBeCloseTo(bb.x, 0);
          }
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      // Een schermlezer hoort het aantal een keer, en het label erbij.
      await expect(page.getByRole("radio", { name: `${tegels[0][0]} ${tegels[0][1]}`, exact: true })).toHaveCount(1);
      await expect(page.getByRole("radio", { name: /Populair/ })).toHaveCount(1);
      await expect(page.getByRole("radio", { name: /×/ })).toHaveCount(0);
    });

test("Hotel Verenkussen heeft geen keuze, geen label en geen pil", async ({ page }) => {
  await open(page, VEREN);
  await expect(prijsVan(page)).toHaveText(/1\.872\$48$/);
  await expect(page.locator("[data-keuze]")).toHaveCount(0);
  await expect(page.getByText(/^(Populair|\d×|.*korting)$/)).toHaveCount(0);
});

test("Memory Foam heeft de vier punten van de eigenaar, met het icoon bij de eerste regel", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await open(page, MEMORY);
  const punten = page.locator("main h1").locator("xpath=following::ul[1]/li");
  await expect(punten).toHaveText(["Afstelbaar naar jouw eigen voorkeur", "Zorgt voor goede ondersteuning van het lichaam", "Vermindert jouw nekklachten", "Verkoelend door CryoTex©"]);
  for (const punt of await punten.all()) {
    const [li, icoon] = [await vak(punt), await vak(punt.locator("svg"))];
    expect([icoon.width, icoon.height, Math.round(icoon.y - li.y)]).toEqual([20, 20, 0]);
  }
  // Paper: 124 hoog op de telefoon, want punt twee loopt door.
  expect(Math.round((await vak(punten.first().locator(".."))).height)).toBe(124);
});

test("de nieuwe prijzen staan op kaart, menu, zoeken, productpagina, in de winkelmand en bij de spaarpunten", async ({ page }) => {
  await page.goto("/hoofdkussens");
  for (const [naam, prijs] of [["OrthiFlex Pillow", "3.471"], ["Memory Foam Pillow", "2.262"], ["3D Sense Pillow", "1.872"], ["Hotel Verenkussen", "1.872"]])
    await expect(page.locator("main").getByRole("article").filter({ hasText: naam }).first()).toContainText(prijs);
  await page.goto("/zoeken?q=orthiflex");
  await expect(page.locator("main").getByRole("article").filter({ hasText: "OrthiFlex" }).first()).toContainText("3.471");
  const menu = await (await page.request.get("/")).text();
  for (const oud of ["2.964", "3.315", "2.028", "1.677"]) expect(menu, oud).not.toContain(oud);

  await open(page, SENSE);
  expect((await page.locator("script[type='application/ld+json']").allTextContents()).join("")).toMatch(/"price":"?48(\.00)?"?[,}]/); // een stuk, zonder actieprijs
  await tegel(page, "4 kussens").click();
  await expect(prijsVan(page)).toHaveText(/6\.747\$173$/);
  await expect(page.getByText("173 spaarpunten")).toBeVisible();
  await knopVan(page).click();
  await page.getByRole("dialog").getByRole("button", { name: /winkelmand/i }).first().click();
  const mand = page.getByRole("dialog", { name: "Je winkelmand" });
  await expect(mand).toContainText("SRD 6.747 ($173)");
  await expect(mand.getByText("SRD 741 korting", { exact: true })).toBeVisible();
});

for (const width of [360, 1440])
  test(`axe op de vier kussenpagina's, ${width} breed`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const pad of [ORTHI, MEMORY, SENSE, VEREN]) {
      await open(page, pad);
      const { violations } = await new AxeBuilder({ page }).options({ rules: { "label-content-name-mismatch": { enabled: true } } }).analyze();
      expect.soft(violations.filter((v) => v.tags.some((t) => t.startsWith("wcag"))).map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`), pad).toEqual([]);
    }
  });
