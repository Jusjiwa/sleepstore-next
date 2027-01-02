// Wat er op /afrekenen staat voor de scripts er zijn: het formulier zelf. Het mag daarna niet verspringen en niets kwijtraken.
import { expect, test, type Page } from "@playwright/test";
import { bedienbaar, eigenAdres, KUSSEN, naarAfrekenen, vulIn } from "./betaalreis";

const DEKBED = { ...KUSSEN, productId: 9999, variationId: 9998, name: "Isabella Katoen Satijn Dekbedovertrek Flowers", variant: "240 × 220 cm", priceCents: 13900 };
const formulier = (page: Page) => page.locator("main form[data-hj-suppress]").filter({ visible: true });

/** Houdt de scripts tegen tot `los()`. */
async function zonderScripts(page: Page, opslag: { mand: object[]; invoer?: object }) {
  await eigenAdres(page);
  await page.addInitScript((o) => {
    localStorage.setItem("ss_cart_v1", JSON.stringify(o.mand));
    if (o.invoer && !sessionStorage.getItem("ss_afrekenen_v1")) sessionStorage.setItem("ss_afrekenen_v1", JSON.stringify(o.invoer));
  }, opslag);
  let los = () => {};
  const klaar = new Promise<void>((k) => (los = k));
  await page.route("**/_next/static/chunks/*.js", async (r) => {
    await klaar;
    await r.continue();
  });
  await page.goto("/afrekenen", { waitUntil: "commit" });
  return los;
}

for (const width of [390, 1440]) {
  test(`het formulier staat er voor de scripts er zijn, en verspringt daarna niet (${width})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const los = await zonderScripts(page, { mand: [KUSSEN, DEKBED] });
    const plekken = () => page.locator("main form[data-hj-suppress] fieldset, main form[data-hj-suppress] button[type=submit]").filter({ visible: true }).evaluateAll((e) => e.map((x) => Math.round(x.getBoundingClientRect().top + scrollY)));
    await expect(formulier(page)).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Afrekenen");
    await expect(page.locator("main [inert]").filter({ visible: true })).toHaveCount(1);
    // Nog geen verzonnen bedragen: wat van de mand afhangt is onzichtbaar tot hij gelezen is.
    await expect(page.getByText("SRD 0").filter({ visible: true })).toHaveCount(0);
    await page.evaluate(() => document.fonts.ready);
    const voor = await plekken();
    los();
    await expect(page.locator("main [inert]")).toHaveCount(0);
    await expect(page.getByLabel("Je bestelling").getByText("$187").first()).toBeVisible();
    expect(await plekken()).toEqual(voor);
    await expect(formulier(page)).toHaveCount(1);
  });
}

test("een lege mand of eerder bezorgen gekozen: geen formulier dat daarna verandert", async ({ browser }) => {
  for (const [opslag, kop] of [
    [{ mand: [] }, "Je winkelmand is leeg"],
    [{ mand: [KUSSEN], invoer: { ontvangst: "bezorgen" } }, "Afrekenen"],
  ] as const) {
    const page = await (await browser.newContext()).newPage();
    await zonderScripts(page, { ...opslag, mand: [...opslag.mand] });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(kop);
    await page.waitForLoadState("domcontentloaded");
    await expect(formulier(page)).toHaveCount(0);
    await page.context().close();
  }
});

test("wat de klant typte staat er na herladen weer, met landcode en adres", async ({ page }) => {
  await naarAfrekenen(page);
  await vulIn(page);
  await page.getByRole("combobox", { name: "Land van je telefoonnummer" }).selectOption("+31");
  await page.locator("main form label").filter({ hasText: "Bezorging op zaterdag" }).click();
  await page.getByLabel("Straat en huisnummer").fill("Teststraat 1");
  const bewaard = () => page.evaluate(() => sessionStorage.getItem("ss_afrekenen_v1"));
  const eerst = await bewaard();
  await page.reload();
  await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
  await expect(page.getByLabel("Straat en huisnummer")).toHaveValue("Teststraat 1");
  await expect(page.getByRole("textbox", { name: "Telefoonnummer" })).toHaveValue("8123456");
  await expect(page.getByRole("combobox", { name: "Land van je telefoonnummer" })).toHaveValue("+31");
  expect(await bewaard()).toBe(eerst);
});

test("zet de browser zelf oude waarden terug voor de scripts er zijn, dan telt alleen wat er bewaard is", async ({ page }) => {
  // Browsers doen dit bij terug en herladen. Het scherm mag nooit iets anders tonen dan wat er verstuurd wordt.
  const los = await zonderScripts(page, { mand: [KUSSEN] });
  await expect(formulier(page)).toBeVisible();
  await page.waitForLoadState("domcontentloaded");
  await page.evaluate(() => {
    for (const f of document.querySelectorAll("main form")) {
      f.querySelector<HTMLInputElement>("[name=voornaam]")!.value = "Spook";
      f.querySelector<HTMLInputElement>("input[type=checkbox]")!.checked = true;
      f.querySelector<HTMLInputElement>("input[type=radio][value=USD]")!.checked = true;
    }
  });
  los();
  await bedienbaar(page);
  await expect(page.getByLabel("Voornaam")).toHaveValue("");
  await expect(page.getByRole("checkbox", { name: /aanbiedingen/ })).not.toBeChecked();
  await expect(page.locator("main input[type=radio][value=SRD]")).toBeChecked();
});
