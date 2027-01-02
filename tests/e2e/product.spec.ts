import { expect, test, type Page } from "@playwright/test";

/** Het voorbeeld onder deze titel op de controlepagina. */
const deel = (page: Page, titel: string) => page.locator("section", { has: page.getByRole("heading", { name: titel, exact: false }) }).first();
const mand = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1") ?? "[]"));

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
