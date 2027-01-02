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
