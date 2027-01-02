import { expect, test, type Page } from "@playwright/test";

const venster = (page: Page) => page.getByRole("dialog", { name: "Je winkelmand" });

test("van kaart naar mand: kies je maat, toegevoegd, mand, aantal en verwijderen", async ({ page }) => {
  await page.goto("/ontwikkel/winkelmand");
  await page.getByRole("button", { name: /Ocean Teal: kies je maat/ }).click();
  const keuze = page.getByRole("dialog", { name: /Kies je maat/ });
  await expect(keuze.getByRole("button", { name: /160 × 200, Queen/ })).toBeDisabled();
  await keuze.getByRole("button", { name: /180 × 200, King/ }).click();
  await expect(keuze).toBeHidden();
  const toegevoegd = page.getByRole("dialog", { name: "Toegevoegd" });
  await expect(toegevoegd).toContainText("SRD 3.861 ($99)");
  await toegevoegd.getByRole("button", { name: "Verder winkelen" }).click();
  await expect(toegevoegd).toBeHidden();
  await expect(venster(page)).toBeHidden();

  await page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first().click();
  await expect(toegevoegd).toContainText("Memory Foam Pillow");
  await expect(toegevoegd).not.toContainText("Ocean Teal");
  await toegevoegd.getByRole("button", { name: "Naar winkelmand" }).click();
  const mand = venster(page);
  await expect(mand).toContainText("2 artikelen");
  await expect(mand).toContainText("SRD 6.123 ($157)");
  const kussen = mand.getByRole("group", { name: "Aantal Memory Foam Pillow" });
  await kussen.getByRole("button", { name: "Eén meer" }).click();
  await expect(mand).toContainText("SRD 8.385 ($215)");
  await mand.getByRole("button", { name: /Verwijderen: Bamboekatoen/ }).click();
  await expect(mand).toContainText("2 artikelen");
  await kussen.getByRole("button", { name: "Eén minder" }).click();
  await kussen.getByRole("button", { name: "Memory Foam Pillow verwijderen" }).click();
  await expect(mand).toContainText("Je winkelmand is leeg.");
  await page.keyboard.press("Escape");
  await expect(mand).toBeHidden();
});

test("het mandje in de kop opent meteen de mand, ook na herladen, en Afrekenen gaat naar de kassa", async ({ page }) => {
  await page.goto("/ontwikkel/winkelmand");
  await page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first().click();
  await page.keyboard.press("Escape");
  await page.reload();
  await page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  await expect(venster(page)).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Toegevoegd" })).toBeHidden();
  await venster(page).getByRole("button", { name: "Afrekenen" }).click();
  await expect(page).toHaveURL("/afrekenen");
  await expect(venster(page)).toBeHidden();
});

test("Afrekenen blijft in beeld, ook met een volle mand", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/ontwikkel/winkelmand");
    await page.evaluate(() => {
      const regel = (i: number) => ({ productId: i, variationId: 0, qty: 1, name: `Artikel ${i}`, variant: "", image: null, priceCents: 1000, href: "/" });
      localStorage.setItem("ss_cart_v1", JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8].map(regel)));
    });
    await page.reload();
    await page.getByRole("button", { name: /Winkelmand openen, 8/ }).click();
    await expect(venster(page).getByRole("button", { name: "Afrekenen" })).toBeInViewport({ ratio: 1 });
  }
});

test("homepage: een lakenset gaat met de echte maten uit de catalogus in de mand", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Bamboekatoen lakenset Desert Brown: kies je maat" }).click();
  const keuze = page.getByRole("dialog", { name: /Kies je maat/ });
  await expect(keuze.getByRole("listitem")).toHaveCount(3);
  await keuze.getByRole("button", { name: /180 × 200, King/ }).click();
  const regel = await page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1") ?? "[]")[0]);
  expect(regel).toMatchObject({ productId: 20559, qty: 1, name: "Bamboekatoen lakenset", variant: "Desert Brown, 180 × 200 cm" });
  expect(regel.variationId).toBeGreaterThan(0);
  await expect(page.getByRole("dialog", { name: "Toegevoegd" })).toContainText("Bamboekatoen lakenset");
});
