import { expect, test } from "@playwright/test";

test("desktop: zoeken tijdens het typen, wissen, niets gevonden en resultaten", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Zoeken", exact: true }).click();
  const scherm = page.getByRole("dialog", { name: "Zoeken" });
  const veld = scherm.getByRole("searchbox", { name: "Zoek een product" });
  await expect(veld).toBeFocused();
  await expect(scherm.getByRole("list", { name: "Categorieën" }).getByRole("link")).toHaveCount(6);
  await page.keyboard.type("dekbed");
  await expect(scherm.getByRole("link", { name: "Dekbedovertrekken" })).toBeVisible();
  await expect(scherm.getByRole("list", { name: "Producten" }).getByRole("link").first()).toContainText("SRD");
  await scherm.getByRole("button", { name: "Wissen" }).click();
  await expect(veld).toBeFocused();
  await page.keyboard.type("matrasje");
  await expect(scherm.getByText("We vonden niets voor “matrasje”.")).toBeVisible();
  await expect(scherm.getByRole("link", { name: "WhatsApp ons" })).toBeVisible();
  await veld.fill("dekbed");
  await scherm.getByRole("link", { name: "Bekijk alle resultaten" }).click();
  await expect(page).toHaveURL("/zoeken?q=dekbed");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Resultaten voor “dekbed”");
  await expect(scherm).toBeHidden();
  await expect(page.getByRole("list", { name: "Zoekresultaten" }).getByRole("article").first()).toBeVisible();
});

test("Escape sluit het zoekscherm en Enter gaat naar de resultaten", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Zoeken", exact: true }).click();
  const scherm = page.getByRole("dialog", { name: "Zoeken" });
  await expect(scherm.getByRole("searchbox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(scherm).toBeHidden();
  await page.getByRole("link", { name: "Zoeken", exact: true }).click();
  await expect(scherm.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("jersey");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/zoeken?q=jersey");
});

test("telefoon: via het menu, en een link sluit zoeken en menu", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu openen" }).click();
  await page.getByRole("button", { name: "Zoek een product" }).click();
  const scherm = page.getByRole("dialog", { name: "Zoeken" });
  await expect(scherm.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("kussen");
  await scherm.getByRole("link", { name: "Hoofdkussens" }).click();
  await expect(page).toHaveURL("/hoofdkussens");
  await expect(scherm).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Menu" })).toBeHidden();
});

test("zonder JavaScript werkt zoeken ook", async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto("/zoeken?q=jersey");
  await expect(page.getByText("Resultaten voor “jersey”")).toBeAttached();
});

test("telt een afgeronde zoekopdracht één keer, en niet tijdens het typen", async ({ page }) => {
  const geteld: unknown[] = [];
  await page.exposeFunction("tel", (tekst: string) => geteld.push(JSON.parse(tekst)));
  await page.addInitScript(() => {
    navigator.sendBeacon = (pad, inhoud) => {
      if (pad === "/api/search-log") void (inhoud as Blob).text().then((window as unknown as { tel: (t: string) => void }).tel);
      return true;
    };
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Zoeken", exact: true }).click();
  const scherm = page.getByRole("dialog", { name: "Zoeken" });
  await expect(scherm.getByRole("searchbox")).toBeFocused();
  await page.keyboard.type("matrasje");
  await expect(scherm.getByText("We vonden niets")).toBeVisible();
  expect(geteld).toEqual([]);
  await page.keyboard.press("Escape");
  await expect.poll(() => geteld).toEqual([{ term: "matrasje", results: 0, clicked: false }]);
  await page.goto("/zoeken?q=ocean%20teal");
  await expect.poll(() => geteld.at(-1)).toEqual({ term: "ocean teal", results: 1, clicked: false });
  expect(geteld).toHaveLength(2);
});
