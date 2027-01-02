// Mijn account buiten de demo, met een nagebootste winkel op de eigen computer en meer dan één klant. Bewijst dat een
// klant nooit iets van een ander ziet, en laat de toestanden zien die de demo niet heeft.
import { expect, test, type Page } from "@playwright/test";
import { startNepwinkel, type Nepwinkel } from "../hulp/nepwinkel";

test.describe.configure({ mode: "serial" });
const POORT = (Number(process.env.E2E_PORT) || 3210) + 100;
let w: Nepwinkel;
test.beforeAll(async () => {
  w = await startNepwinkel(POORT);
});
test.afterAll(() => w?.stop());
test.use({ baseURL: `http://localhost:${POORT}` });

const PAGINAS = ["/account", "/account/bestellingen", "/account/gegevens"];
const VAN_ANNA = /Annaklant|anna@|800 0011|80000?11|801[1-7]|147 punten/;
const VAN_BERT = /Bertklant|bert@|800 0022/;

async function log(page: Page, klant: number) {
  await page.getByLabel("WhatsApp nummer", { exact: true }).fill(`80000${klant}`);
  await page.keyboard.press("Enter");
  await page.getByLabel("Code", { exact: true }).fill("123456");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
}
/** Alles wat de pagina bevat, ook wat verborgen staat en wat React voor later bewaart. */
const alles = async (page: Page) => (await page.content()) + (await page.locator("input").evaluateAll((v) => v.map((i) => (i as HTMLInputElement).value).join(" ")));

/** Alleen de vondst in de melding, niet de hele pagina. */
const gevonden = (tekst: string, wat: RegExp) => wat.exec(tekst)?.[0] ?? null;

test("twee klanten tegelijk zien alleen zichzelf, en wie niet is ingelogd niemand", async ({ browser, baseURL }) => {
  const [anna, bert, niemand] = await Promise.all([1, 2, 3].map(async () => (await browser.newContext({ baseURL })).newPage()));
  await Promise.all([anna.goto("/account"), bert.goto("/account")]);
  await Promise.all([log(anna, 11), log(bert, 22)]);
  for (const adres of PAGINAS) {
    await Promise.all([anna, bert, niemand].map((p) => p.goto(adres)));
    await Promise.all([anna, bert].map((p) => expect(p.getByRole("heading", { level: 1 })).toHaveText("Mijn account")));
    await expect(niemand.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
    await expect(anna.locator("main")).toContainText(VAN_ANNA_OP[adres]);
    expect(gevonden(await alles(anna), VAN_BERT), adres).toBeNull();
    expect(gevonden(await alles(bert), VAN_ANNA), adres).toBeNull();
    expect(gevonden(await alles(niemand), VAN_ANNA), adres).toBeNull();
    expect(gevonden(await alles(niemand), VAN_BERT), adres).toBeNull();
    // Ook het antwoord zelf, en de losse gegevens die de router ophaalt.
    for (const headers of [{}, { RSC: "1" }, { RSC: "1", "Next-Router-Prefetch": "1" }] as Record<string, string>[]) {
      expect(gevonden(await (await bert.request.get(adres, { headers })).text(), VAN_ANNA)).toBeNull();
      expect(gevonden(await (await niemand.request.get(adres, { headers })).text(), VAN_ANNA)).toBeNull();
    }
  }
  // Bestelling, factuur, bewijs en betaallink van een ander.
  expect((await bert.request.get("/api/account/factuur/8011")).status()).toBe(404);
  expect((await bert.request.get("/api/account/bewijs/71")).status()).toBe(404);
  expect((await bert.request.get("/api/account/betalen/8017", { maxRedirects: 0 })).headers().location).toBe("/account");
  expect((await anna.request.get("/api/account/betalen/8017", { maxRedirects: 0 })).headers().location).toBe("/bestelling/8017?key=wc_order_geheim8017");
  await Promise.all([anna, bert, niemand].map((p) => p.context().close()));
});
const VAN_ANNA_OP: Record<string, RegExp> = { "/account": /147 punten/, "/account/bestellingen": /Bestelling 8017/, "/account/gegevens": /800 0011/ };

test("na uitloggen staat er niets meer, ook niet na terugbladeren of voor de volgende klant", async ({ page }) => {
  await page.goto("/account");
  await log(page, 11);
  const menu = page.getByRole("navigation", { name: "Mijn account" });
  await menu.getByRole("link", { name: "Bestellingen" }).click();
  await expect(page.getByRole("heading", { name: "Bestelling 8017" })).toBeVisible();
  await menu.getByRole("link", { name: "Gegevens" }).click();
  await expect(page.getByLabel("Achternaam")).toHaveValue("Annaklant");
  await page.goto("/contact");
  await page.goto("/account/bestellingen");
  await expect(page.getByRole("heading", { name: "Bestelling 8017" })).toBeVisible();
  // Niets van de klant in een adres.
  expect(page.url()).toMatch(/\/account\/bestellingen$/);

  await menu.getByRole("button", { name: "Uitloggen" }).click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
  expect((await page.context().cookies()).map((c) => c.name)).not.toContain("ss_session");
  expect(await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))).not.toMatch(VAN_ANNA);
  expect(gevonden(await alles(page), VAN_ANNA)).toBeNull();
  for (let i = 0; i < 4; i++) {
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Mijn account");
    expect(gevonden(await alles(page), VAN_ANNA), page.url()).toBeNull();
  }

  await page.goto("/account/gegevens");
  await log(page, 22);
  await expect(page).toHaveURL("/account/gegevens");
  await expect(page.getByLabel("Achternaam")).toHaveValue("Bertklant");
  await page.goBack();
  await page.goForward();
  await expect(page.getByLabel("Achternaam")).toHaveValue("Bertklant");
  expect(gevonden(await alles(page), VAN_ANNA)).toBeNull();
});

test("een verlopen sessie gaat naar inloggen en daarna terug naar dezelfde plek", async ({ page }) => {
  await page.goto("/account/bestellingen?aantal=10");
  await log(page, 11);
  await expect(page).toHaveURL("/account/bestellingen?aantal=10");
  await expect(page.getByRole("heading", { name: /^Bestelling 80/ })).toHaveCount(7);

  w.klanten[0].versie++;
  await page.getByRole("navigation", { name: "Mijn account" }).getByRole("link", { name: "Gegevens" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
  await expect(page).toHaveURL("/account/gegevens");
  await log(page, 11);
  await expect(page.getByLabel("Voornaam")).toHaveValue("Anna");

  // Ook als het pas bij een knop blijkt.
  w.klanten[0].versie++;
  await page.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
  await expect(page).toHaveURL("/account/gegevens");
});

test("storing: nette melding zonder details, en daarna weer verder", async ({ page }) => {
  await page.goto("/account");
  await log(page, 11);
  w.plat = true;
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Even geen verbinding");
  expect(await page.locator("main").innerText()).not.toMatch(/digest|CoreError|stack|500/i);
  w.plat = false;
  await page.getByRole("button", { name: "Probeer opnieuw" }).click();
  await expect(page.getByText("147 punten", { exact: true })).toBeVisible();
});

test("bestellingen in elke toestand", async ({ page }) => {
  await page.goto("/account/bestellingen");
  await log(page, 11);
  const kaart = (n: number) => page.getByRole("region", { name: `Bestelling ${n}` });
  await expect(kaart(8017).getByText("Je betaling is nog niet binnen.")).toBeVisible();
  await expect(kaart(8017).getByRole("link", { name: "Nu betalen" })).toHaveAttribute("href", "/api/account/betalen/8017");
  await expect(kaart(8017).getByRole("link", { name: "Betaalbewijs uploaden" })).toHaveAttribute("href", "/api/account/betalen/8017#betaalbewijs");
  await expect(kaart(8017).getByText("50 punten onderweg")).toBeVisible();
  await expect(kaart(8016).getByText("We controleren je betaling.")).toBeVisible();
  await expect(kaart(8016).getByRole("link", { name: "Betaalbewijs bekijken" })).toHaveAttribute("href", "/api/account/bewijs/71");
  await expect(kaart(8016).getByRole("link", { name: "Nu betalen" })).toHaveCount(0);
  await expect(kaart(8015).getByRole("link", { name: "Nu betalen" })).toBeVisible();
  await expect(kaart(8014).getByText("Deze bestelling is terugbetaald.")).toBeVisible();
  // Koers van toen niet vastgelegd: alleen dollars.
  await expect(kaart(8013).getByText("$50")).toBeVisible();
  await expect(kaart(8013).getByText("SRD")).toHaveCount(0);
  await expect(kaart(8012)).toHaveCount(0);
  w.verzoeken.length = 0;
  await page.getByRole("link", { name: "Toon meer" }).click();
  await expect(kaart(8012).getByText("Deze bestelling is vervallen.")).toBeVisible();
  await expect(kaart(8011).getByText("In de winkel")).toBeVisible();
  await expect(kaart(8011).getByText("SRD 1.888")).toBeVisible();
  await expect(kaart(8011).getByText("147 punten erbij")).toBeVisible();
  await expect(page.getByRole("link", { name: "Toon meer" })).toHaveCount(0);
  // Eén verzoek voor de hele lijst, ook op Punten: nooit een los verzoek per bestelling.
  await page.goto("/account");
  await expect(page.getByText("Je betaling is nog niet binnen.").first()).toBeVisible();
  expect(w.verzoeken.filter((v) => v.includes("/me/orders"))).toEqual(["GET /me/orders", "GET /me/orders"]);
});

test("lege toestanden en een saldo onder nul", async ({ browser, baseURL }) => {
  const bert = await (await browser.newContext({ baseURL })).newPage();
  await bert.goto("/account");
  await log(bert, 22);
  await expect(bert.getByText("0 punten", { exact: true })).toBeVisible();
  await expect(bert.getByText("Nog 100 punten tot je eerste korting.")).toBeVisible();
  await expect(bert.getByText("Je hebt nog geen code.")).toBeVisible();
  await bert.goto("/account/bestellingen");
  await expect(bert.getByText("Je hebt nog geen bestellingen.")).toBeVisible();
  await bert.goto("/account/gegevens");
  await expect(bert.getByText("Nog niet bevestigd")).toBeVisible();
  await expect(bert.getByText("Nog niet ingevuld")).toBeVisible();
  await bert.context().close();

  const carla = await (await browser.newContext({ baseURL })).newPage();
  await carla.goto("/account");
  await log(carla, 33);
  await expect(carla.getByText("0 punten", { exact: true })).toBeVisible();
  await expect(carla.getByRole("button", { name: "Inwisselen" })).toHaveCount(0);
  await carla.context().close();
});

test("gaat het antwoord op inwisselen verloren, dan kost opnieuw proberen geen tweede keer punten", async ({ page }) => {
  await page.goto("/account");
  await log(page, 11);
  await page.getByRole("button", { name: "Inwisselen" }).click();
  const d = page.getByRole("dialog");
  w.verliesAntwoord = true;
  await d.getByRole("button", { name: "Inwisselen" }).click();
  await expect(d.getByRole("alert")).toBeVisible();
  await d.getByRole("button", { name: "Inwisselen" }).click();
  await expect(d).toBeHidden();
  expect(new Set(w.inwisselingen).size).toBe(1);
  await expect(page.getByText("47 punten", { exact: true })).toBeVisible();
  await expect(page.getByText("SS-7K3M-Q9PD")).toHaveCount(1);
  await expect(page.getByRole("listitem").filter({ hasText: "SS-7K3M-Q9PD" })).toBeFocused();
  await page.reload();
  await expect(page.getByText("47 punten", { exact: true })).toBeVisible();
  await expect(page.getByText("Nog 53 punten tot je volgende korting.")).toBeVisible();
});

test("naam, nummer en mailadres wijzigen komt echt in het account", async ({ page }) => {
  await page.goto("/account/gegevens");
  await log(page, 11);
  await page.getByLabel("Voornaam").fill("  Annabel ");
  await page.getByRole("button", { name: "Opslaan" }).click();
  await expect(page.getByText("Opgeslagen")).toBeVisible();

  await page.getByRole("button", { name: "WhatsApp nummer wijzigen" }).click();
  const d = page.getByRole("dialog");
  await expect(d.getByLabel("Nieuw WhatsApp nummer")).toBeFocused();
  await d.getByLabel("Nieuw WhatsApp nummer").fill("8000011");
  await page.keyboard.press("Enter");
  await expect(d.getByText("Dit is al je nummer.")).toBeVisible();
  await d.getByLabel("Nieuw WhatsApp nummer").fill("8000012");
  await page.keyboard.press("Enter");
  await d.getByLabel("Code op je nieuwe nummer").fill("123456");
  await d.getByLabel("Code op je oude nummer").fill("111111");
  await page.keyboard.press("Enter");
  await expect(d.getByText("Deze code klopt niet. Probeer het opnieuw.")).toBeVisible();
  await expect(d.getByLabel("Code op je oude nummer")).toBeFocused();
  await d.getByLabel("Code op je oude nummer").fill("123456");
  await page.keyboard.press("Enter");
  await expect(d).toBeHidden();
  await expect(page.getByText("+597 8000012")).toBeVisible();

  await page.getByRole("button", { name: "E-mailadres wijzigen" }).click();
  await d.getByLabel("Nieuw e-mailadres").fill("nieuw@voorbeeld.test");
  await page.keyboard.press("Enter");
  await d.getByLabel("Code", { exact: true }).fill("123456");
  await page.keyboard.press("Enter");
  await expect(page.getByText("nieuw@voorbeeld.test")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Voornaam")).toHaveValue("Annabel");
});

test("elke fout bij inloggen heeft zijn eigen tekst", async ({ page }) => {
  await page.goto("/account");
  const nummer = page.getByLabel("WhatsApp nummer", { exact: true });
  await nummer.fill("12");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Vul een geldig nummer in.")).toBeVisible();
  await expect(nummer).toBeFocused();
  await expect(nummer).toHaveAttribute("aria-describedby", /-fout$/);
  await nummer.fill("8000099");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Te veel pogingen. Probeer het over een paar minuten opnieuw.")).toBeVisible();
  await page.route("**/api/account/login", (r) => r.abort());
  await nummer.fill("8000011");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Geen verbinding. Controleer je internet en probeer het opnieuw.")).toBeVisible();
  await page.unroute("**/api/account/login");
  w.plat = true;
  await page.keyboard.press("Enter");
  await expect(page.getByText("We konden de winkel nu niet bereiken. Probeer het zo opnieuw.")).toBeVisible();
  w.plat = false;

  await page.keyboard.press("Enter");
  const code = page.getByLabel("Code", { exact: true });
  for (const [invoer, tekst] of [["12", "Vul de 6 cijfers van je code in."], ["111111", "Deze code klopt niet. Probeer het opnieuw."], ["222222", "Te veel pogingen. Vraag een nieuwe code aan."]]) {
    await code.fill(invoer);
    await page.keyboard.press("Enter");
    await expect(page.getByText(tekst)).toBeVisible();
    await expect(code).toBeFocused();
  }
  await page.getByRole("button", { name: "Stuur nieuwe code" }).click();
  await code.fill("333333");
  await page.getByRole("button", { name: "Inloggen", exact: true }).click();
  await expect(page.getByText("Deze code is verlopen. Vraag een nieuwe aan.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Stuur nieuwe code" })).toBeVisible();
});

test("een onbekend nummer krijgt precies hetzelfde scherm als een bekend nummer", async ({ page }) => {
  const scherm = async (nummer: string) => {
    await page.goto("/account");
    await page.getByLabel("WhatsApp nummer", { exact: true }).fill(nummer);
    await page.keyboard.press("Enter");
    await expect(page.getByLabel("Code", { exact: true })).toBeVisible();
    return (await page.locator("main").innerText()).replace(/\+597 [\d ]+/, "").replace(/\d+ seconden?/, "");
  };
  expect(await scherm("8000055")).toBe(await scherm("8000011"));
});
