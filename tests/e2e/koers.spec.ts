// Alleen met npm run test:meten: de nepwinkel geeft koers 41, de ingebouwde is 39. Wat de browser uitrekent moet hetzelfde zijn als wat
// er in de vooraf gebouwde pagina staat, en er mag niets verspringen als de koers binnenkomt.
import { expect, test, type Page } from "@playwright/test";

test.skip(process.env.METEN !== "1", "alleen met npm run test:meten");

// Alleen de eigen server: de meetscripts en de foto's van de winkel zijn hier niet nodig en gaan dus ook niet naar buiten.
test.beforeEach(({ page }) => page.route((url) => url.hostname !== "localhost", (route) => route.abort()));

const KOERS = 41;
const srd = (dollars: number) => String(Math.round(dollars * KOERS)).replace(/\B(?=(\d{3})+$)/g, ".");
const PRIJS = "main h1 ~ * .letter-prijs, main .letter-prijs";
const lees = async (page: Page) => {
  const regel = page.locator(PRIJS).first();
  return { srd: (await regel.innerText()).replace(/\D*$/, "").replace(/^SRD\s*/, "").trim(), dollars: Number((await regel.locator("xpath=following-sibling::*[1]").innerText()).replace(/[$,]/g, "")) };
};

test("productpagina: server en browser rekenen met de koers van de winkel", async ({ page, request }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { cls: number };
    w.cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => !(e as unknown as { hadRecentInput: boolean }).hadRecentInput && (w.cls += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
  });
  const voorraad = page.waitForResponse(/\/api\/voorraad/);
  await page.goto("/product/hotel-verenkussen");
  // De laatste vraag van de pagina. De nepwinkel kent geen voorraad, dus dit is meteen de proef dat er dan niets verandert.
  expect((await voorraad).status()).toBe(503);
  await page.waitForTimeout(500);
  const nu = await lees(page);
  expect(nu.srd).toBe(srd(nu.dollars));
  const html = await (await request.get("/product/hotel-verenkussen")).text();
  expect(html).toContain(`>${nu.srd}<`);
  expect(html).not.toContain(`>${String(Math.round(nu.dollars * 39)).replace(/\B(?=(\d{3})+$)/g, ".")}<`);
  expect(await page.evaluate(() => (window as unknown as { cls: number }).cls)).toBeLessThan(0.02);

  // In de mand rekent alleen de browser.
  await page.getByRole("button", { name: "In winkelmand" }).click();
  await expect(page.getByRole("dialog").getByText(new RegExp(`SRD ${srd(nu.dollars)}`)).first()).toBeVisible();
});

test("een andere keuze, en een volgende pagina zonder herladen, houden de koers", async ({ page }) => {
  await page.goto("/hoeslakens");
  await page.getByRole("list", { name: "Hoeslakens" }).getByRole("link", { name: /Jersey hoeslaken/ }).first().click();
  await expect(page).toHaveURL(/\/product\//);
  const maat = page.locator("main select").first();
  const maten = await maat.locator("option:not([disabled])").evaluateAll((o) => (o as HTMLOptionElement[]).map((x) => x.value).filter(Boolean));
  expect(maten.length).toBeGreaterThan(1);
  for (const m of [maten[0], maten.at(-1)!]) {
    await maat.selectOption(m);
    const nu = await lees(page);
    expect(nu.srd, m).toBe(srd(nu.dollars));
  }
});
