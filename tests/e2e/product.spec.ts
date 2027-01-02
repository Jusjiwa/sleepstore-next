import { expect, test, type Page } from "@playwright/test";

/** Het voorbeeld onder deze titel op de controlepagina. */
const deel = (page: Page, titel: string) => page.locator("section", { has: page.getByRole("heading", { name: titel, exact: false }) }).first();
const mand = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1") ?? "[]"));

test.describe("controlepagina", () => {
test.beforeEach(async ({ page }) => {
  await page.goto("/ontwikkel/product");
  // Een keuze van vóór het moment dat React de lijst overneemt telt nog niet; zie docs/structuur.md, bekende punten.
  await page.waitForFunction(() => Object.keys(document.querySelector("main select") ?? {}).some((k) => k.startsWith("__reactProps")));
});

test("aantal: prijs, korting en punten gaan mee met de keuze", async ({ page }) => {
  const kussen = deel(page, "Kussen: aantal");
  await expect(kussen.getByText("Bespaar SRD 468 (10%)")).toBeVisible();
  await expect(kussen.getByText("58 spaarpunten")).toBeVisible();
  await kussen.getByText("2 kussens", { exact: true }).click();
  await expect(kussen.getByText("104 spaarpunten")).toBeVisible();
  await kussen.getByRole("button", { name: "In winkelmand" }).click();
  await expect.poll(async () => (await mand(page))[0]).toMatchObject({ variationId: 2, qty: 1, priceCents: 10400, variant: "2 kussens" });
});

test("keuze werkt met het toetsenbord", async ({ page }) => {
  const set = deel(page, "Lakenset");
  await set.getByRole("radio", { name: "Desert Brown" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(set.getByRole("radio", { name: "Ocean Teal" })).toBeChecked();
  await expect(set.getByRole("heading", { level: 1 })).toHaveText("Bamboekatoen lakenset Ocean Teal");
});

test("hoeslaken: eerst een maat kiezen, maathulp kiest hem voor je", async ({ page }) => {
  const laken = deel(page, "Hoeslaken");
  const lijst = laken.getByLabel("Maat", { exact: true });
  await expect(lijst).toHaveValue("");
  await laken.getByRole("button", { name: "In winkelmand" }).click();
  await expect(lijst).toBeFocused();
  expect(await mand(page)).toHaveLength(0);
  await page.keyboard.press("Escape");
  await laken.getByRole("button", { name: "Maathulp" }).click();
  const paneel = page.getByRole("dialog", { name: "Maathulp" });
  await paneel.getByLabel("Breedte van je matras in cm").fill("140");
  await expect(paneel.getByText("Bij 140 cm past 140 × 200 cm, maar die is uitverkocht.")).toBeVisible();
  await paneel.getByLabel("Breedte van je matras in cm").fill("180");
  await expect(paneel.getByText("Die is gekozen.")).toBeVisible();
  await paneel.getByRole("button", { name: "Klaar" }).click();
  await expect(lijst).toHaveValue("160/180 × 200 cm");
  await laken.getByRole("button", { name: "In winkelmand" }).click();
  await expect.poll(async () => (await mand(page))[0]).toMatchObject({ productId: 7431, variant: "Wit, 160/180 × 200 cm", priceCents: 2500 });
});

test("uitverkochte maat of kleur geeft het seintje", async ({ page }) => {
  const laken = deel(page, "Hoeslaken");
  await laken.getByLabel("Maat", { exact: true }).selectOption("140 × 200 cm");
  await expect(laken.getByText("zodra deze maat weer op voorraad is")).toBeVisible();
  await laken.getByTitle("Paars").click();
  await expect(laken.getByText("zodra deze kleur weer op voorraad is")).toBeVisible();
  await laken.getByRole("button", { name: "Geef me een seintje" }).click();
  await expect(laken.getByText("Vul een geldig WhatsApp nummer in.")).toBeVisible();
  await laken.getByTitle("Rood").click();
  await laken.getByLabel("Maat", { exact: true }).selectOption("160/180 × 200 cm");
  await expect(laken.getByRole("button", { name: "In winkelmand" })).toBeVisible();
});

test("galerij: vergroten, bladeren en sluiten; film start pas na een tik", async ({ page }) => {
  const kussen = deel(page, "Kussen: aantal");
  await expect(kussen.locator("video")).toHaveCount(0);
  await kussen.getByRole("button", { name: "Vergroot foto 1 van 4" }).click();
  const venster = page.getByRole("dialog", { name: "Foto's van Memory Foam Pillow" });
  await venster.getByRole("button", { name: "Volgende foto" }).click();
  await expect.poll(() => venster.getByRole("group").evaluate((el) => Math.round(el.scrollLeft / el.clientWidth))).toBe(1);
  await page.keyboard.press("Escape");
  await expect(venster).toBeHidden();
  await kussen.getByRole("button", { name: /^Afspelen/ }).click();
  await expect(kussen.locator("video")).toBeVisible();
});

test("galerij op de telefoon: vegen zet de stip verder", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const rij = deel(page, "Kussen: aantal").getByRole("group", { name: "Productfoto's" });
  await expect(async () => {
    await rij.evaluate((el) => el.scrollBy({ left: el.scrollLeft < 50 ? 300 : 5 }));
    await expect(rij.locator("xpath=following-sibling::div[1]/span").nth(1)).toHaveClass(/w-5/, { timeout: 500 });
  }).toPass();
});

test("spaarpunten: uitleg opent en sluit, focus gaat terug", async ({ page }) => {
  const knop = deel(page, "Kussen: aantal").getByRole("button", { name: /Verdien 58 spaarpunten/ });
  await knop.click();
  await expect(page.getByRole("dialog", { name: "Spaarpunten" }).getByText("100 spaarpunten = $5 korting")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(knop).toBeFocused();
});
});

const JERSEY = "/product/hoeslaken-jersey-wit";

test.describe("echte productpagina's", () => {
  test("de keuze staat in het adres en komt na herladen terug", async ({ page }) => {
    await page.goto(JERSEY);
    await expect(page.getByLabel("Maat", { exact: true })).toHaveValue("");
    await expect(page.getByText(/^(SRD )?507$/).first()).toBeVisible();
    await page.getByTitle("Paars").click();
    await expect(page).toHaveURL(/\?kleur=paars$/);
    await page.getByLabel("Maat", { exact: true }).selectOption("160/180 × 200 cm");
    await expect(page).toHaveURL(/\?kleur=paars&maat=160-180x200$/);
    await page.reload();
    await expect(page.getByLabel("Maat", { exact: true })).toHaveValue("160/180 × 200 cm");
    await expect(page.getByText(/^(SRD )?975$/).first()).toBeVisible();
    await expect(page.getByRole("radio", { name: "Paars" })).toBeChecked();
    // De canonieke link blijft zonder keuze.
    await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", new RegExp(`${JERSEY}$`));
    await page.getByRole("button", { name: "In winkelmand" }).first().click();
    await expect.poll(async () => (await mand(page))[0]).toMatchObject({ productId: 4433, variationId: 4436, qty: 1, priceCents: 2500 });
    await expect(page.getByRole("dialog").filter({ hasText: /Toegevoegd/i })).toBeVisible();
  });

  test("een keuze van voor het wakker worden blijft staan", async ({ page }) => {
    let los = () => {};
    const wacht = new Promise<void>((r) => (los = r));
    await page.route(/_next\/static.*\.js/, async (route) => {
      await wacht;
      await route.continue();
    });
    await page.goto(JERSEY, { waitUntil: "commit" });
    await page.getByLabel("Maat", { exact: true }).selectOption("140 × 200 cm");
    los();
    await expect(page).toHaveURL(/maat=140x200/);
    await expect(page.getByText(/^(SRD )?741$/).first()).toBeVisible();
  });

  test("lakenset: andere kleur geeft het eigen adres, de titel en de kop", async ({ page }) => {
    await page.goto("/product/signature-4-delige-beddengoedset-desert-brown");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await page.getByRole("radio", { name: "Ocean Teal" }).check({ force: true });
    await expect(page).toHaveURL(/\/product\/signature-4-delige-beddengoedset-ocean-teal/);
    await expect(page).toHaveTitle(/Ocean Teal/);
  });

  test("uitverkochte kleur: seintje stuurt de goede variant en toont elke uitkomst", async ({ page }) => {
    const verzoeken: unknown[] = [];
    let status = 503;
    await page.route("**/api/stock-alert", async (route) => {
      verzoeken.push(route.request().postDataJSON());
      await route.fulfill({ status, json: { ok: status === 200 } });
    });
    await page.goto(`${JERSEY}?kleur=bruin`);
    const knop = page.getByRole("button", { name: "Geef me een seintje" });
    await knop.click();
    await expect(page.getByText("Vul een geldig WhatsApp nummer in.")).toBeVisible();
    expect(verzoeken).toHaveLength(0);
    await page.getByLabel("WhatsApp nummer").fill("8000000");
    await knop.click();
    await expect(page.getByText("We konden je aanmelding niet versturen.")).toBeVisible();
    status = 400;
    await knop.click();
    await expect(page.getByText("Vul een geldig WhatsApp nummer in.")).toBeVisible();
    status = 200;
    await knop.click();
    await expect(page.getByText("Gelukt. Je krijgt een WhatsApp bericht")).toBeVisible();
    expect(verzoeken.at(-1)).toMatchObject({ productId: 4443, variationId: 0, consent: true });
  });

  test("een sierkussen is een voorbeeld en niet te koop", async ({ page }) => {
    await page.goto("/product/sierkussen-terracotta");
    await expect(page.getByText("Voorbeeld", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "In winkelmand" })).toBeDisabled();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);
    await expect(page.getByRole("button", { name: "In winkelmand" })).toHaveCount(1);
  });

  test("gift voucher: drie waardes", async ({ page }) => {
    await page.goto("/product/gift-vouchers");
    await page.getByRole("radio", { name: /150/ }).check({ force: true });
    await page.getByRole("button", { name: "In winkelmand" }).first().click();
    await expect.poll(async () => (await mand(page))[0]).toMatchObject({ variationId: 23104, priceCents: 15000 });
  });

  test("bestelbalk komt pas als de knop uit beeld is", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/product/cryotex-orthiflex-pillow");
    const knoppen = page.getByRole("button", { name: "In winkelmand" });
    await expect(knoppen).toHaveCount(1);
    await page.evaluate(() => scrollTo(0, 2500));
    await expect(knoppen).toHaveCount(2);
  });

  test("alleen de bedoelde data: geen sterren, prijs in dollars", async ({ page }) => {
    await page.goto("/product/cryotex-orthiflex-pillow");
    const blokken = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("");
    expect(blokken).toContain('"priceCurrency":"USD"');
    expect(blokken).toContain('"BreadcrumbList"');
    expect(blokken).not.toMatch(/aggregateRating|"review/);
  });

  for (const [oud, nieuw] of [
    ["/p/hoeslaken-jersey-paars/", `${JERSEY}?kleur=paars`],
    ["/product/hoeslaken-jersey-paars", `${JERSEY}?kleur=paars`],
    ["/p/cryotex-orthiflex-pillow/", "/product/cryotex-orthiflex-pillow"],
    ["/c/hoeslakens/jersey-hoeslakens/", "/hoeslakens?soort=jersey"],
    ["/hoeslakens/satijn", "/hoeslakens?soort=satijn"],
    ["/hoofdkussens/", "/hoofdkussens"],
  ]) {
    test(`oud adres ${oud} komt in één stap goed uit`, async ({ request }) => {
      const r = await request.get(oud, { maxRedirects: 0 });
      expect(r.status()).toBe(308);
      expect(r.headers().location).toBe(nieuw);
      expect((await request.get(nieuw, { maxRedirects: 0 })).status()).toBe(200);
    });
  }
});
