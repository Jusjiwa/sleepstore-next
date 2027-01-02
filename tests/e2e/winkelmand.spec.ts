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
      const regel = (i: number) => ({ productId: i, variationId: 0, qty: 1, name: `Artikel ${i}`, variant: "", image: null, priceCents: 1000, href: "/product/hotel-verenkussen" });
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

/** De lakenset in 180 × 200 uit de catalogus van de demo; de prijs mag een oude zijn. */
const LAKENSET = { productId: 20559, variationId: 20561, qty: 1, name: "Bamboekatoen lakenset", variant: "Desert Brown, 180 × 200 cm", image: null, priceCents: 9900, href: "/product/hotel-verenkussen" };
const metMand = (page: Page, regels: object[]) => page.addInitScript((r) => localStorage.getItem("ss_cart_v1") ?? localStorage.setItem("ss_cart_v1", JSON.stringify(r)), regels);
const regelsIn = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1") ?? "[]"));

test("past hier goed bij: kaartjes, gemeten bij tonen en toevoegen, en de herkomst gaat mee naar de bestelling", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { gemeld: unknown[] };
    w.gemeld = [];
    navigator.sendBeacon = (adres, inhoud) => {
      if (String(adres).endsWith("/api/reco-log")) void (inhoud as Blob).text().then((t) => w.gemeld.push(...JSON.parse(t).events));
      return true;
    };
  });
  const gemeld = () => page.evaluate(() => (window as unknown as { gemeld: { type: string; place: string; from: number; to: number }[] }).gemeld);
  await metMand(page, [LAKENSET]);
  await page.goto("/");
  await page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  const rij = venster(page).getByRole("region", { name: "Past hier goed bij" });
  // Een dekbed en een kussen. De lakenset in een andere kleur stond hier ook, maar wat al in de mand ligt bevelen we nooit aan (overdracht 7.1).
  await expect(rij.getByRole("listitem")).toHaveCount(2);
  await expect.poll(async () => (await gemeld()).filter((e) => e.type === "shown").length).toBe(2);
  expect((await gemeld()).every((e) => e.place === "cart" && e.from === 20559)).toBe(true);

  await rij.getByRole("button", { name: "Hotel Verenkussen in winkelmand" }).click();
  await expect(venster(page)).toContainText("2 artikelen");
  // Wat in de mand ligt staat niet meer bij de aanraders.
  await expect(rij.getByText("Hotel Verenkussen")).toHaveCount(0);
  expect((await gemeld()).filter((e) => e.type === "added")).toEqual([{ type: "added", place: "cart", from: 20559, to: 23160 }]);
  expect((await regelsIn(page))[1]).toMatchObject({ productId: 23160, reco: "cart:20559" });
  // Nog een keer openen telt niet nog een keer als gezien.
  const gezien = (await gemeld()).filter((e) => e.type === "shown").map((e) => `${e.from}:${e.to}`);
  expect(new Set(gezien).size).toBe(gezien.length);
});

test("een bewaarde mand krijgt de prijs van nu, en de staffelkorting staat bij de regel", async ({ page }) => {
  await metMand(page, [{ ...LAKENSET, priceCents: 5000 }]);
  await page.goto("/");
  await page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  await expect(venster(page)).toContainText("SRD 3.861 ($99)");
  expect((await regelsIn(page))[0].priceCents).toBe(9900);
  // De korting zit in de prijs van de winkel, alleen bij kussens; hier een lakenset met een nagemaakte korting.
  await page.route("**/afrekenen/mand?*", (r) => r.fulfill({ json: { ingelogd: true, regels: { "20559:20561": { cents: 9900, bespaarCents: 1000 } }, aanraders: [] } }));
  await page.reload();
  await page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  await expect(venster(page).getByText("SRD 390 korting", { exact: true })).toBeVisible();
  await expect(venster(page)).toContainText("Met deze bestelling spaar je 99 punten.");
});

test("zonder antwoord van de winkel werkt de mand gewoon, en twee tabbladen houden dezelfde mand", async ({ page, context }) => {
  await context.route("**/afrekenen/mand?*", (r) => r.abort());
  await metMand(page, [LAKENSET]);
  await page.goto("/");
  await page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  await expect(venster(page)).toContainText("Log in om punten te sparen.");
  await expect(venster(page).getByText("Past hier goed bij")).toHaveCount(0);
  const ander = await context.newPage();
  await ander.goto("/");
  await ander.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).click();
  await venster(ander).getByRole("button", { name: "Eén meer" }).click();
  await expect(venster(page)).toContainText("2 artikelen");
  await venster(page).getByRole("button", { name: /Verwijderen/ }).click();
  await expect(venster(ander)).toContainText("Je winkelmand is leeg.");
});
