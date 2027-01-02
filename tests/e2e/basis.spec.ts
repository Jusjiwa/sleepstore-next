import { expect, test } from "@playwright/test";

/** Elke pagina die bij deze ronde hoort. Een nieuwe pagina komt hier bij. */
/** Elke controlepagina heeft zijn eigen voorbeelden, dus daar staan meer h1 op. */
const CONTROLE = ["/ontwikkel", "/ontwikkel/product", "/ontwikkel/categorie", "/ontwikkel/winkelmand", "/ontwikkel/afrekenen", "/ontwikkel/account"];
const PAGINAS = ["/", ...CONTROLE, "/contact", "/recensies", "/veelgestelde-vragen", "/algemene-voorwaarden", "/hoeslakens", "/product/hotel-verenkussen", "/zoeken?q=dekbed"];
const BREEDTES = [360, 390, 768, 1100, 1440];

for (const pagina of PAGINAS) {
  test(`${pagina} scrolt nergens zijwaarts en heeft één h1`, async ({ page }) => {
    for (const width of BREEDTES) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pagina);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, `${pagina} op ${width}`).toBeLessThanOrEqual(0);
    }
    if (!CONTROLE.includes(pagina)) await expect(page.locator("main h1")).toHaveCount(1);
  });
}

test("een onbekend adres is bij het eerste bezoek al een 404 met onze eigen pagina", async ({ page, request }) => {
  const uniek = Date.now();
  for (const adres of [`/onbekend-${uniek}`, `/hoeslakens/onbekend-${uniek}`, `/product/onbekend-${uniek}`, `/een/twee/${uniek}`]) {
    expect((await request.get(adres)).status(), adres).toBe(404);
  }
  const antwoord = await page.goto(`/product/ook-onbekend-${uniek}`);
  expect(antwoord?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deze pagina bestaat niet");
  await page.getByRole("link", { name: "Naar home" }).click();
  await expect(page).toHaveURL("/");
});

test("het cijfer is overal 4.9/5 en 19 recensies", async ({ page }) => {
  for (const pagina of PAGINAS) {
    await page.goto(pagina);
    const tekst = await page.locator("body").innerText();
    expect(tekst, pagina).not.toMatch(/5\.0(?!\d)|18 recensies/);
  }
  await page.goto("/product/hotel-verenkussen");
  await expect(page.getByRole("button", { name: /Beoordeling/ }).first()).toContainText("4.9/5");
});

test("tekst op een lichte kaart in een rij is leesbaar: contrast minstens 4,5", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.locator(".rij > li[data-buiten='true']").first().waitFor({ state: "attached" });
  const laagste = await page.evaluate(() => {
    const getal = (c: string) => (c.match(/[\d.]+/g) ?? []).map(Number);
    const licht = ([r, g, b]: number[]) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    let min = Infinity;
    for (const el of document.querySelectorAll<HTMLElement>(".rij > li[data-buiten='true'] *")) {
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()) || !el.offsetWidth || el.closest("svg")) continue;
      let doorzichtig = 1;
      let vlak: number[] | null = null;
      for (let e: HTMLElement | null = el; e; e = e.parentElement) {
        doorzichtig *= Number(getComputedStyle(e).opacity);
        const bg = getal(getComputedStyle(e).backgroundColor);
        if (!vlak && (bg[3] ?? 1) > 0.99) vlak = bg;
      }
      const achter = vlak ?? [255, 255, 255];
      const kleur = getal(getComputedStyle(el).color).map((v, i) => v * doorzichtig + (achter[i] ?? 0) * (1 - doorzichtig));
      const [a, b] = [licht(kleur), licht(achter)].sort((x, y) => y - x);
      min = Math.min(min, (a + 0.05) / (b + 0.05));
    }
    return min;
  });
  expect(laagste).toBeGreaterThanOrEqual(4.5);
  expect(laagste).toBeLessThan(21);
});
