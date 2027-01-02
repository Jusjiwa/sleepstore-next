import { expect, test } from "@playwright/test";

const kaarten = "ul[aria-label=Hoeslakens] > li";

test("desktop: filteren op maat en kleur staat in het adres en werkt na herladen", async ({ page }) => {
  await page.goto("/ontwikkel/categorie");
  const kolom = page.getByRole("complementary", { name: "Filters" });
  await expect(page.locator(kaarten)).toHaveCount(5);
  await kolom.getByLabel("160/180 × 200 cm").check();
  await expect(page.locator(kaarten)).toHaveCount(2);
  await expect(page).toHaveURL(/\?maat=160-180x200$/);
  await kolom.getByLabel("Roze").check();
  await expect(page.getByRole("status").first()).toHaveText("1 product");
  await page.reload();
  await expect(page.locator(kaarten)).toHaveCount(1);
  await expect(kolom.getByLabel("Roze")).toBeChecked();
  await kolom.getByRole("button", { name: "Wis" }).click();
  await expect(page).toHaveURL(/\/ontwikkel\/categorie$/);
  await page.getByLabel("Sorteer").selectOption("prijs-af");
  await expect(page.locator(kaarten).first()).toContainText("Double Jersey hoeslaken");
});

test("desktop: een combinatie zonder resultaat geeft de lege lijst", async ({ page }) => {
  await page.goto("/ontwikkel/categorie?maat=90x220&kleur=paars");
  await expect(page.getByText("Geen producten gevonden")).toBeVisible();
  await page.locator("main").getByRole("button", { name: "Wis" }).last().click();
  await expect(page.locator(kaarten)).toHaveCount(5);
});

test("telefoon: knop per soort, filterblad en sorteerblad", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ontwikkel/categorie");
  await page.getByRole("button", { name: "Percale", exact: true }).click();
  await expect(page.locator(kaarten)).toHaveCount(1);
  await page.getByRole("button", { name: "Percale", exact: true }).click();
  await page.getByRole("button", { name: "Filters" }).click();
  const blad = page.getByRole("dialog", { name: "Filter op" });
  await blad.getByLabel("200 × 200 cm", { exact: true }).check();
  await blad.getByRole("button", { name: "Toon 2 producten" }).click();
  await expect(blad).toBeHidden();
  await expect(page.locator(kaarten)).toHaveCount(2);
  await page.getByRole("button", { name: "Sorteren" }).click();
  await page.getByRole("dialog", { name: "Sorteer op" }).getByRole("button", { name: "Prijs hoog naar laag" }).click();
  await expect(page.locator(kaarten).first()).toContainText("Waterdicht");
});

const CATEGORIEEN = ["hoofdkussens", "sierkussens", "lakensets", "dekbedden", "hoeslakens", "dekbedovertrekken", "kussenslopen", "oplegmatrassen", "bad-en-beauty"];
for (const pad of CATEGORIEEN) {
  test(`/${pad}: één kop, producten, niets buiten beeld op 360`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    expect((await page.goto(`/${pad}`))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator("main a[href^='/product/']").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("/hoeslakens: soort uit het adres, filter en terug", async ({ page }) => {
  await page.goto("/hoeslakens?soort=satijn");
  const rij = page.getByRole("list", { name: "Hoeslakens" }).getByRole("article");
  await expect(rij).toHaveCount(1);
  await expect(rij.first()).toContainText("Satijn");
  await page.locator("main").getByRole("button", { name: "Wis" }).first().click();
  await expect(page).toHaveURL(/\/hoeslakens$/);
  await expect(rij).toHaveCount(5);
});

test("/hoeslakens: kaart met maten opent Kies je maat", async ({ page }) => {
  await page.goto("/hoeslakens");
  const paneel = page.getByRole("dialog", { name: /Kies je maat/ });
  // Eén tik, meteen: het raster wordt niet vervangen als de filters wakker worden.
  await page.getByRole("article").filter({ hasText: "Waterdicht hoeslaken" }).getByRole("button").click();
  await expect(paneel).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(paneel).toBeHidden();
});

test("/hoeslakens: filters en mandjes staan al in de vooraf gebouwde pagina", async ({ page, request }) => {
  expect(await (await request.get("/hoeslakens")).text()).toContain("Filter op");
  await page.goto("/hoeslakens", { waitUntil: "commit" });
  const knop = page.getByRole("article").filter({ hasText: "Waterdicht hoeslaken" }).getByRole("button");
  const eerste = await knop.elementHandle();
  await page.waitForLoadState("networkidle");
  expect(await eerste!.evaluate((el) => el.isConnected)).toBe(true);
});

test("/hoofdkussens: vergelijken met streepjes en knop naar elk kussen", async ({ page }) => {
  await page.goto("/hoofdkussens");
  await expect(page.getByRole("link", { name: /^Bekijk kussen/ })).toHaveCount(4);
});

test("een categorie die niet bestaat is een 404 met een eigen titel", async ({ page }) => {
  await page.goto("/bestaat-niet");
  await expect(page).toHaveTitle(/Deze pagina bestaat niet/);
});
