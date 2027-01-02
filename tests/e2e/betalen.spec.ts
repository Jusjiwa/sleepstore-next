import { expect, test, type Page } from "@playwright/test";
import { bedienbaar, bestelknop, eigenAdres, foto, inloggen, KUSSEN, melding, naarAfrekenen, openKassa, PREORDER, vulIn } from "./betaalreis";

test("afrekenen: foutmeldingen, bezorgen, munt en punten", async ({ page }) => {
  await page.goto("/ontwikkel/afrekenen");
  const deel = page.locator("#afrekenen");
  const knop = deel.locator("button[type=submit]");
  await knop.click();
  await expect(deel.getByText("Controleer de gemarkeerde velden.")).toBeVisible();
  await expect(deel.getByLabel("Voornaam")).toBeFocused();
  for (const fout of ["Vul je voornaam in.", "Vul je achternaam in.", "Vul een geldig e-mailadres in."]) await expect(deel.getByText(fout)).toBeVisible();

  // Een fout gaat weg zodra hij is opgelost; wat is ingevuld blijft staan.
  await deel.getByLabel("Voornaam").fill("Ana");
  await expect(deel.getByText("Vul je voornaam in.")).toHaveCount(0);
  await deel.getByLabel("Achternaam").fill("Bos");
  await deel.locator("input[type=tel]").fill("12");
  await knop.click();
  await expect(deel.getByText("een Surinaams nummer heeft 6 of 7 cijfers")).toBeVisible();
  await deel.locator("input[type=tel]").fill("8123456");
  await deel.getByLabel("E-mailadres").fill("ana@voorbeeld.sr");

  await expect(deel.getByLabel("Straat en huisnummer")).toHaveCount(0);
  await deel.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
  await expect(deel.getByRole("radio", { name: /Betalen in de winkel/ })).toBeDisabled();
  await expect(knop).toContainText("SRD 5.226");
  await knop.click();
  await expect(deel.getByText("Vul je straat en huisnummer in.")).toBeVisible();
  await deel.getByLabel("Straat en huisnummer").fill("Voorbeeldstraat 1");
  await deel.getByRole("radio", { name: /USD/ }).check({ force: true });
  await expect(knop).toContainText("$134");
  await knop.click();
  await expect(knop).toHaveText("Even geduld");
  await expect(deel.getByText('"ontvangst":"bezorgen","munt":"USD"')).toBeVisible();

  const in_ = page.locator("#ingelogd");
  await in_.getByRole("button", { name: "Punten gebruiken" }).click();
  await expect(in_.getByText("Je houdt 47 punten over.")).toBeVisible();
  await expect(in_.locator("button[type=submit]")).toContainText("SRD 4.641");
  await in_.getByRole("button", { name: "Toch niet gebruiken" }).click();
  await expect(in_.locator("button[type=submit]")).toContainText("SRD 4.836");
});

test("betalen in de winkel vervangt het formulier", async ({ page }) => {
  await page.goto("/ontwikkel/afrekenen");
  const deel = page.locator("#afrekenen");
  await deel.getByRole("radio", { name: /Ophalen/ }).focus();
  await deel.getByRole("radio", { name: /Online overboeken/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(deel.getByText("Kom langs in de winkel")).toBeVisible();
  await expect(deel.locator("button[type=submit]")).toHaveCount(0);
  await expect(page.locator("#preorder").getByText("Betalen in de winkel")).toHaveCount(0);
});

test("betaalscherm: munt kiezen, kopiëren, bewijs uploaden en vervangen", async ({ page, context, browserName }) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/ontwikkel/afrekenen");
  const deel = page.locator("#betalen");
  await expect(deel.getByText("11709898")).toHaveCount(0);
  // Op het zichtbare vlak tikken, zoals een klant: force slaat de controle over of de sectie na het springen al getekend is.
  await deel.locator("label", { hasText: "SRD" }).click();
  await expect(deel.getByRole("radio", { name: /SRD/ })).toBeChecked();
  await expect(deel.getByText("11709898")).toBeVisible();
  await deel.getByRole("button", { name: "Kopieer Bedrag" }).click();
  await expect(deel.getByText("Gekopieerd")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("4836");
  await deel.getByRole("radio", { name: /EUR/ }).check({ force: true });
  await expect(deel.getByText("11709936")).toBeVisible();
  await expect(deel.getByText("Gekopieerd")).toHaveCount(0);
  await deel.getByRole("button", { name: "Laat iemand anders betalen" }).click();
  await expect(deel.getByText("Link gekopieerd")).toBeVisible();

  const kies = async (name: string, mimeType: string, buffer = Buffer.from("x")) => {
    const kiezer = page.waitForEvent("filechooser");
    await deel.getByRole("button", { name: /Kies een bestand|Opnieuw proberen|Vervangen/ }).click();
    await (await kiezer).setFiles({ name, mimeType, buffer });
  };
  await kies("brief.docx", "application/msword");
  await expect(deel.getByText("Dit bestand kunnen we niet lezen.")).toBeVisible();
  await kies("groot.pdf", "application/pdf", Buffer.alloc(4 * 1024 * 1024 + 1));
  await expect(deel.getByText("Dit bestand is te groot.")).toBeVisible();
  await kies("mislukt.jpg", "image/jpeg");
  await expect(deel.getByText("Uploaden is niet gelukt.")).toBeVisible();
  await kies("bon.jpg", "image/jpeg");
  await expect(deel.getByRole("progressbar")).toBeVisible();
  await expect(deel.getByRole("heading", { level: 1 })).toHaveText("Je betaalbewijs is binnen.");
  // Bewijs binnen: geen aansporing, geen link voor een ander en geen WhatsApp knop. De rekening blijft staan, zoals in Paper.
  await expect(deel.getByText("11709936")).toBeVisible();
  await expect(deel.getByText("Betaal meteen, dan is je bestelling van jou.")).toHaveCount(0);
  await expect(deel.getByText("Laat iemand anders betalen")).toHaveCount(0);
  await expect(deel.getByText("Stuur betaalbewijs via WhatsApp")).toHaveCount(0);
  await kies("bon.pdf", "application/pdf");
  await expect(deel.getByRole("link", { name: "Openen" })).toBeVisible();
  await deel.getByRole("button", { name: "Verwijderen" }).click();
  await expect(deel.getByRole("button", { name: "Kies een bestand" })).toBeVisible();
});

test("vervallen bestelling: nergens een rekeningnummer", async ({ page }) => {
  await page.goto("/ontwikkel/afrekenen");
  const deel = page.locator("#geannuleerd");
  await expect(deel.getByText(/117099|11709898/)).toHaveCount(0);
  await deel.getByRole("button", { name: "Bestelling terughalen" }).click();
  await expect(deel.getByRole("alert")).toBeVisible();
  await deel.getByRole("button", { name: "Ik heb al betaald" }).click();
  await expect(deel.getByRole("button", { name: "Kies een bestand" })).toBeVisible();
  await expect(page.locator("#ander-klaar").getByText("Maak niets meer over.")).toHaveCount(2);
});

for (const [width, height] of [[390, 844], [768, 1024], [1440, 900]]) {
  test(`de hele weg op ${width}: ophalen en bezorgen, van kaart tot betaalscherm`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await eigenAdres(page);
    const breuk: string[] = [];
    page.on("pageerror", (e) => breuk.push(String(e)));
    await page.goto("/");
    await page.getByRole("button", { name: "Bamboekatoen lakenset Desert Brown: kies je maat" }).click();
    await page.getByRole("dialog", { name: /Kies je maat/ }).getByRole("button", { name: /180 × 200, King/ }).click();
    await page.getByRole("dialog", { name: "Toegevoegd" }).getByRole("button", { name: "Naar winkelmand" }).click();
    const mand = page.getByRole("dialog", { name: "Je winkelmand" });
    await mand.getByRole("button", { name: "Hotel Verenkussen in winkelmand" }).click();
    await expect(mand).toContainText("SRD 5.733 ($147)");
    await mand.getByRole("button", { name: "Afrekenen" }).click();
    await expect(page).toHaveURL("/afrekenen");
    await vulIn(page);
    await expect(bestelknop(page)).toContainText("SRD 5.733 overboeken");

    let verzoek: Record<string, unknown> = {};
    page.on("request", (r) => r.url().endsWith("/api/checkout") && (verzoek = r.postDataJSON()));
    await bestelknop(page).click();
    await expect(page).toHaveURL("/bestelling/1?demo=open&munt=SRD");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
    await expect(page.getByText("Demo: er is geen echte bestelling geplaatst.")).toBeVisible();
    // Wat er precies verstuurd wordt: geen naam van een product, geen prijs, wel de herkomst en waar de klant binnenkwam.
    expect(verzoek).toMatchObject({ expectedTotalCents: 14700, usePoints: 0, currency: "SRD", consent: "granted", website: "", fulfilment: { method: "pickup" }, customer: { phone: "+597 8123456" } });
    expect(verzoek.lines).toEqual([{ productId: 20559, variationId: 20561, qty: 1 }, { productId: 23160, variationId: 23192, qty: 1, reco: "cart:20559" }]);
    expect(new URL(verzoek.sourceUrl as string).pathname).toBe("/");
    expect(Number(verzoek.elapsedMs)).toBeGreaterThanOrEqual(3000);
    expect(verzoek).not.toHaveProperty("offers");
    expect(await page.evaluate(() => [localStorage.getItem("ss_cart_v1"), sessionStorage.getItem("ss_afrekenen_v1"), localStorage.getItem("ss_checkout_id_v1")])).toEqual(["[]", null, null]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);

    // Terug: de mand is leeg, er valt niets nog een keer te bestellen.
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je winkelmand is leeg");

    await naarAfrekenen(page);
    await vulIn(page);
    await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
    await bestelknop(page).click();
    await expect(page.getByLabel("Straat en huisnummer")).toBeFocused();
    await expect(page.getByLabel("Straat en huisnummer")).toHaveAccessibleDescription("Vul je straat en huisnummer in.");
    await page.getByLabel("Straat en huisnummer").fill("Voorbeeldstraat 1");
    await page.getByLabel("Wijk of herkenningspunt (optioneel)").fill("Naast de bakker");
    await page.getByRole("radio", { name: /EUR/ }).check({ force: true });
    await page.getByLabel("Stuur mij aanbiedingen per e-mail").check();
    await bestelknop(page).click();
    await expect(page).toHaveURL("/bestelling/1?demo=bezorgen&munt=EUR");
    expect(verzoek).toMatchObject({ expectedTotalCents: 5800, currency: "EUR", offers: true, fulfilment: { method: "delivery", street: "Voorbeeldstraat 1", district: "Naast de bakker" } });
    await expect(page.getByText("11709936")).toBeVisible();
    await expect(page.getByText("bezorgen we je bestelling op zaterdag")).toBeVisible();
    expect(breuk).toEqual([]);
  });
}

test("een dubbele klik, een verbroken verbinding en herladen geven samen één checkoutId", async ({ page }) => {
  await naarAfrekenen(page);
  await vulIn(page);
  const ids: string[] = [];
  let weg = true;
  await page.route("**/api/checkout", async (r) => {
    ids.push(r.request().postDataJSON().checkoutId);
    if (weg) return r.abort();
    await new Promise((k) => setTimeout(k, 300));
    await r.continue();
  });
  // Twee klikken in dezelfde tel, nog voor het scherm zich bijwerkt.
  await page.locator("main form").evaluate((f: HTMLFormElement) => {
    f.requestSubmit();
    f.requestSubmit();
  });
  await expect(bestelknop(page)).toHaveText("Even geduld");
  await expect(melding(page)).toContainText("Betaal nog niets.");
  expect(ids).toHaveLength(1);

  // Herladen: alles staat er nog en het is dezelfde poging.
  await page.reload();
  await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
  await expect(page.getByRole("textbox", { name: "Telefoonnummer" })).toHaveValue("8123456");
  weg = false;
  await bestelknop(page).dblclick();
  await expect(page).toHaveURL(/\/bestelling\/1\?/);
  expect(ids).toHaveLength(2);
  expect(ids[1]).toBe(ids[0]);
});

test("elke foutcode van het bestellen heeft een eigen melding, en mand en invoer blijven staan", async ({ page }) => {
  await naarAfrekenen(page);
  await vulIn(page);
  let antwoord: object | "html" = {};
  const verzoeken: { checkoutId: string; expectedTotalCents: number }[] = [];
  await page.route("**/api/checkout", (r) => {
    verzoeken.push(r.request().postDataJSON());
    return antwoord === "html" ? r.fulfill({ status: 504, contentType: "text/html", body: "<h1>Timeout</h1>" }) : r.fulfill({ status: 409, json: { ok: false, ...antwoord } });
  });
  const probeer = async (a: object | "html") => {
    antwoord = a;
    const voor = verzoeken.length;
    await bestelknop(page).click();
    await expect.poll(() => verzoeken.length).toBe(voor + 1);
    await expect(bestelknop(page)).toBeEnabled();
  };

  await probeer({ code: "validation", message: "Controleer de gemarkeerde velden.", fields: { "customer.email": "Vul een geldig e-mailadres in." } });
  await expect(page.getByLabel("E-mailadres")).toBeFocused();
  await expect(page.getByLabel("E-mailadres")).toHaveAccessibleDescription("Vul een geldig e-mailadres in.");

  await probeer({ code: "out_of_stock", message: "x", fields: { lines: "23160:23192" } });
  await expect(melding(page)).toContainText("Hotel Verenkussen is niet (genoeg) op voorraad. Pas je winkelmand aan.");
  await expect(page.getByRole("region", { name: "Je bestelling" })).toContainText("Niet (genoeg) op voorraad.");
  await melding(page).getByRole("button", { name: "Winkelmand wijzigen" }).click();
  await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
  await page.keyboard.press("Escape");

  for (const a of [{ code: "rate_limited", message: "Te veel pogingen. Wacht een paar minuten en probeer het opnieuw." }, { code: "unavailable", message: "We konden je bestelling nu niet verwerken." }, { code: "not_live", message: "Online bestellen is op dit moment nog niet mogelijk." }]) {
    await probeer(a);
    await expect(melding(page)).toContainText(a.message);
  }
  await probeer("html");
  await expect(melding(page)).toContainText("je bestelling wordt nooit dubbel geplaatst");

  // Prijs gewijzigd: eerst het nieuwe bedrag, en pas bij de volgende druk van de klant gaat dat bedrag mee.
  await probeer({ code: "price_changed", message: "Het totaalbedrag is gewijzigd.", newTotalCents: 5000 });
  await expect(melding(page)).toContainText("Nieuw totaal: SRD 1.950.");
  await expect(bestelknop(page)).toContainText("SRD 1.950");
  await page.waitForTimeout(500);
  const aantal = verzoeken.length;
  await probeer({ code: "already_placed", message: "Deze bestelling is al geplaatst.", redirect: "/bestelling/12?key=wc_order_x" });
  expect(verzoeken).toHaveLength(aantal + 1);
  expect(verzoeken.at(-1)!.expectedTotalCents).toBe(5000);
  // De knop werkt (zie de test hieronder), maar het adres met de sleutel staat nergens in de pagina: hier draaien meetscripts mee.
  await expect(melding(page).getByRole("button", { name: "Bekijk je bestelling" })).toBeVisible();
  expect(await page.content()).not.toContain("wc_order_x");
  expect(new Set(verzoeken.map((v) => v.checkoutId)).size).toBe(1);
  await melding(page).getByRole("button", { name: "Nieuwe bestelling plaatsen" }).click();
  await probeer({ code: "unavailable", message: "Later." });
  expect(new Set(verzoeken.map((v) => v.checkoutId)).size).toBe(2);

  await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1")!).length)).toBe(1);
});

test("al geplaatst: de knop opent de bestelling, zonder link en zonder sleutel in de pagina", async ({ page }) => {
  await naarAfrekenen(page);
  await vulIn(page);
  await page.route("**/api/checkout", (r) => r.fulfill({ status: 409, json: { ok: false, code: "already_placed", message: "Deze bestelling is al geplaatst.", redirect: "/bestelling/1?demo=open&key=wc_order_x" } }));
  await bestelknop(page).click();
  const knop = melding(page).getByRole("button", { name: "Bekijk je bestelling" });
  await expect(knop).toBeVisible();
  expect(await page.content()).not.toContain("wc_order_x");
  await knop.click();
  await expect(page).toHaveURL("/bestelling/1?demo=open&key=wc_order_x");
});

test("twee tabbladen met dezelfde mand delen één checkoutId, een andere mand krijgt een nieuw", async ({ page, context }) => {
  await naarAfrekenen(page);
  const ids: string[] = [];
  await context.route("**/api/checkout", (r) => (ids.push(r.request().postDataJSON().checkoutId), r.fulfill({ status: 503, json: { ok: false, code: "unavailable", message: "Later." } })));
  const tweede = await context.newPage();
  await tweede.goto("/afrekenen");
  for (const p of [page, tweede]) {
    await vulIn(p);
    await bestelknop(p).click();
    await expect(melding(p)).toContainText("Later.");
  }
  expect(ids).toHaveLength(2);
  expect(ids[1]).toBe(ids[0]);

  await naarAfrekenen(page, [{ ...KUSSEN, qty: 2 }]);
  await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
  await bestelknop(page).click();
  await expect(melding(page)).toContainText("Later.");
  expect(ids).toHaveLength(3);
  expect(ids[2]).not.toBe(ids[0]);
});

test("afrekenen stond al open met een lege mand: na het bestellen staat er nooit dat de mand leeg is", async ({ page, context }) => {
  await openKassa(page, []);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je winkelmand is leeg");
  const ander = await context.newPage();
  await ander.goto("/contact");
  await ander.evaluate((r) => localStorage.setItem("ss_cart_v1", JSON.stringify(r)), [KUSSEN]);
  await vulIn(page);
  // Tussen de klik en het betaalscherm wisselt de pagina nog één keer: precies dan mag de klant niet denken dat er iets mis is.
  const koppen: string[] = [];
  page.on("console", (m) => m.text().startsWith("kop:") && koppen.push(m.text().slice(4)));
  await page.evaluate(() => {
    const kop = () => [...document.querySelectorAll("h1")].filter((h) => h.checkVisibility()).map((h) => h.textContent).join("+");
    new MutationObserver(() => console.log(`kop:${kop()}`)).observe(document.querySelector("main")!, { childList: true, subtree: true });
  });
  await bestelknop(page).click();
  await expect(page).toHaveURL("/bestelling/1?demo=open&munt=SRD");
  expect(new Set(koppen)).toEqual(new Set(["Afrekenen"]));
});

test("uitloggen wist het afrekenen, en gegevens uit het account komen nooit in de opslag van de browser", async ({ page }) => {
  await naarAfrekenen(page);
  await page.goto("/account");
  await inloggen(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
  await page.goto("/afrekenen");
  const opslag = () => page.evaluate(() => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]));
  const ACCOUNT = /Demo|Klant|000 ?0000|demo@example|Voorbeeldstraat/;
  // De winkel vult in wat hij weet; de klant typt alleen zijn achternaam anders.
  await expect(page.getByLabel("E-mailadres")).toHaveValue("demo@example.com");
  await page.getByLabel("Achternaam").fill("Getypt");
  await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
  await expect(page.getByLabel("Straat en huisnummer")).toHaveValue("Voorbeeldstraat 1");
  await page.getByLabel("Wijk of herkenningspunt (optioneel)").fill("Naast de bakker");
  await expect.poll(opslag).toContain("Naast de bakker");
  expect(await opslag()).toContain("Getypt");
  expect(await opslag()).not.toMatch(ACCOUNT);

  await page.goto("/account");
  await page.getByRole("button", { name: "Uitloggen" }).locator("visible=true").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
  expect(await opslag()).not.toMatch(/Getypt|bakker|ss_afrekenen|ss_checkout/);
  await page.goto("/afrekenen");
  await bedienbaar(page);
  for (const veld of ["Voornaam", "Achternaam", "E-mailadres"]) await expect(page.getByLabel(veld)).toHaveValue("");
  await expect(page.getByRole("textbox", { name: "Telefoonnummer" })).toHaveValue("");
  await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
  await expect(page.getByLabel("Straat en huisnummer")).toHaveValue("");
  // Ook niet via de terugknop naar het afrekenen van toen hij nog was ingelogd.
  for (let i = 0; i < 3; i++) {
    await page.goBack();
    expect(await page.locator("input").evaluateAll((v) => v.map((x) => (x as HTMLInputElement).value).join(" "))).not.toMatch(/Getypt|demo@example|Voorbeeldstraat/);
  }
});

test("formulier, besteloverzicht en inlogvenster zijn gemarkeerd als niet op te nemen", async ({ page }) => {
  await naarAfrekenen(page);
  await expect(page.locator("main form[data-hj-suppress]")).toHaveCount(1);
  await expect(page.locator("section[aria-label='Je bestelling'][data-hj-suppress]")).toHaveCount(1);
  await page.getByRole("button", { name: /Log in en spaar/ }).click();
  const veld = page.getByRole("dialog", { name: "Inloggen" }).getByRole("textbox", { name: "WhatsApp nummer" });
  await veld.fill("8123456");
  const gemerkt = (l: typeof veld) => l.evaluate((el) => el.closest("[data-hj-suppress]") !== null);
  expect(await gemerkt(veld)).toBe(true);
  await page.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
  const code = page.getByRole("dialog", { name: "Vul je code in" });
  expect(await gemerkt(code.locator("input").first())).toBe(true);
  // Het nummer staat in deze stap als tekst in het venster.
  expect(await gemerkt(code.getByText(/8123456|812 3456/).first())).toBe(true);
});

test("de server zelf weigert een oude prijs en een uitverkocht artikel", async ({ page }) => {
  // Zonder verse prijzen houdt de mand de oude prijs; de server merkt het dan pas bij het bestellen.
  await page.route("**/afrekenen/mand?*", (r) => r.abort());
  await naarAfrekenen(page, [{ ...KUSSEN, priceCents: 4000 }]);
  await vulIn(page);
  await bestelknop(page).click();
  await expect(melding(page)).toContainText("Nieuw totaal: SRD 1.872.");
  // Ook de losse regel, de som van de producten en de mand zelf staan op de prijs van nu.
  const overzicht = page.getByRole("region", { name: "Je bestelling" });
  await expect(overzicht.getByRole("listitem")).toContainText("SRD 1.872");
  await expect(overzicht).not.toContainText("1.560");
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("ss_cart_v1")!)[0].priceCents)).toBe(4800);
  await bestelknop(page).click();
  await expect(page).toHaveURL(/\/bestelling\/1\?/);

  await naarAfrekenen(page, [{ ...KUSSEN, productId: 4433, variationId: 4435, name: "Jersey hoeslaken", priceCents: 1900 }]);
  await vulIn(page);
  await bestelknop(page).click();
  await expect(melding(page)).toContainText("Jersey hoeslaken is niet (genoeg) op voorraad.");
});

test("inloggen bij het afrekenen: gegevens en punten, en een gewijzigd aantal punten bevestigt de klant zelf", async ({ page }) => {
  await naarAfrekenen(page);
  await page.getByLabel("Voornaam").fill("Ana");
  await expect(page.getByText("Punten gebruiken")).toHaveCount(0);
  await page.getByRole("button", { name: /Log in en spaar 48 punten/ }).click();
  const inlog = page.getByRole("dialog", { name: "Inloggen" });
  await inlog.getByRole("textbox", { name: "WhatsApp nummer" }).fill("8123456");
  await inlog.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
  await page.getByRole("dialog", { name: "Vul je code in" }).locator("input").first().pressSequentially("123456");
  const inloggen = page.getByRole("dialog", { name: "Vul je code in" }).getByRole("button", { name: "Inloggen" });
  if (await inloggen.isVisible()) await inloggen.click();
  await expect(page.getByText("Met deze bestelling spaar je 48 punten.")).toBeVisible();
  // Wat de klant typte blijft, de rest komt uit zijn account.
  await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
  await expect(page.getByLabel("Achternaam")).toHaveValue("Klant");
  await expect(page.getByRole("textbox", { name: "Telefoonnummer" })).toHaveValue("000 0000");

  await page.getByRole("button", { name: "Punten gebruiken" }).click();
  await expect(page.getByText("Je gebruikt 400 punten")).toBeVisible();
  await expect(bestelknop(page)).toContainText("SRD 1.092"); // $48 - $20
  let verzoeken = 0;
  await page.route("**/api/checkout", (r) => (++verzoeken === 1 ? r.fulfill({ status: 409, json: { ok: false, code: "points_changed", message: "Je kunt nu 100 punten gebruiken. Controleer het nieuwe bedrag en bestel opnieuw.", usePoints: 100, newTotalCents: 4300 } }) : r.continue()));
  await bestelknop(page).click();
  await expect(melding(page)).toContainText("Nieuw totaal: SRD 1.677.");
  await expect(page.getByText("Je gebruikt 100 punten")).toBeVisible();
  await page.waitForTimeout(500);
  expect(verzoeken).toBe(1);
  const tweede = page.waitForRequest("**/api/checkout");
  await bestelknop(page).click();
  expect((await tweede).postDataJSON()).toMatchObject({ usePoints: 100, expectedTotalCents: 4300 });
  await expect(page).toHaveURL(/\/bestelling\/1\?/);
  await expect(page.getByText("121 punten onderweg, te gebruiken 14 dagen na je betaling.")).toBeVisible();
});

test("een artikel dat nog niet op voorraad is: melding en andere knop", async ({ page }) => {
  // Alleen een pre-order: ophalen, en geen blok "Let op", zoals in Paper.
  await naarAfrekenen(page, [PREORDER]);
  await expect(page.getByRole("radio", { name: /Bezorging op zaterdag/ })).toBeDisabled();
  await expect(page.getByText("Een pre-order bezorgen we niet")).toBeVisible();
  await expect(page.getByText(/^Let op/)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Je bestelling" })).toContainText("1 kussen, pre-order");
  await expect(page.getByText("Nog niet op voorraad. Ophalen in de winkel.")).toBeVisible();
  await naarAfrekenen(page, [KUSSEN, PREORDER]);
  await expect(page.getByRole("radio", { name: /Bezorging op zaterdag/ })).toBeEnabled();
  const letop = page.getByText("Let op: Memory Foam Pillow is nog niet op voorraad.").locator("..");
  await expect(letop).toContainText("Je betaalt nu voor je hele bestelling. De andere artikelen liggen direct na je betaling klaar.");
  await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
  await expect(letop).not.toContainText("liggen direct");
  await page.getByRole("radio", { name: /Ophalen in de winkel/ }).check({ force: true });
  await expect(bestelknop(page)).toHaveText("Pre-orderen en nu SRD 4.134 overboeken");
  await expect(page.getByText("Betalen in de winkel")).toHaveCount(0);
});

const REKENING = /^11709(898|928|936)$/;
const STATEN: [demo: string, kop: string, wel: (string | RegExp)[], rekening: boolean, upload: boolean][] = [
  ["open", "Je bestelling is ontvangen, maar nog niet betaald.", ["Betaal meteen, dan is je bestelling van jou.", "Laat iemand anders betalen", "Maak een account en krijg alsnog 121 punten"], true, true],
  ["bewijs", "Je betaalbewijs is binnen.", [/Ontvangen op .*\. We controleren je betaling\./], true, false],
  ["bewijsander", "Je betaalbewijs is binnen.", [/Ontvangen op/, "Nog een betaalbewijs sturen"], true, false],
  ["gecontroleerd", "Je betaalbewijs is binnen.", [/Ontvangen op/], true, false],
  ["afgekeurd", "Je bestelling is ontvangen, maar nog niet betaald.", ["Het bedrag op je betaalbewijs klopt niet."], true, true],
  ["onleesbaar", "Je bestelling is ontvangen, maar nog niet betaald.", ["We kunnen je betaalbewijs niet lezen."], true, true],
  ["nietontvangen", "Je bestelling is ontvangen, maar nog niet betaald.", ["We hebben je betaling niet ontvangen."], true, true],
  ["vol", "Je betaalbewijs is binnen.", [/Ontvangen op/], true, false],
  ["uitverkocht", "Een artikel uit je bestelling is uitverkocht.", ["Hotel Verenkussen, 2 kussens is niet meer op voorraad.", "Maak niets meer over."], false, false],
  ["betaald", "Je betaling is ontvangen. Bedankt!", ["Naar de homepage"], false, false],
  ["vervallen", "Je bestelling is vervallen.", ["Bestelling terughalen", /Terughalen kan tot en met \d+ \w+\./, "Ik heb al betaald"], false, false],
  ["vervallenlaat", "Je bestelling is vervallen.", ["Ik heb al betaald"], false, false],
  ["vervallenuitverkocht", "Je bestelling is vervallen.", ["Hotel Verenkussen, 2 kussens is niet meer op voorraad."], false, false],
  ["teruggehaald", "Je bestelling is ontvangen, maar nog niet betaald.", ["Je bestelling is terug."], true, true],
  ["nietgevonden", "We kunnen deze bestelling niet tonen.", ["De link klopt niet of is verlopen."], false, false],
  ["storing", "We kunnen deze bestelling niet tonen.", ["Opnieuw proberen"], false, false],
];
test("betaalscherm: elke toestand, en rekeningnummers alleen als er betaald mag worden", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [demo, kop, wel, rekening, upload] of STATEN) {
    await page.goto(`/bestelling/1?demo=${demo}&munt=SRD`);
    await expect(page.getByRole("heading", { level: 1 }), demo).toHaveText(kop);
    expect((await page.getByRole("heading", { level: 1 }).boundingBox())!.width, demo).toBeGreaterThan(200);
    for (const t of wel) await expect(page.locator("main").getByText(t).first(), demo).toBeVisible();
    await expect(page.getByText(REKENING), demo).toHaveCount(rekening ? 1 : 0);
    await expect(page.getByRole("button", { name: "Kies een bestand" }), demo).toHaveCount(upload ? 1 : 0);
    await expect(page.getByText(/7 dagen|24 uur|gereserveerd|vasthoud/i), demo).toHaveCount(0);
    if (demo !== "vervallen") await expect(page.getByRole("button", { name: "Bestelling terughalen" }), demo).toHaveCount(0);
  }
});

const kiezer = (page: Page) => page.getByLabel("Betaalbewijs kiezen");
/** Een bestand kiezen kan pas als de pagina is opgestart: een klant komt er via de knop, die dan ook pas werkt. */
const opgestart = (page: Page) => expect.poll(() => kiezer(page).evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps")))).toBe(true);
const pdf = (bytes = 200) => Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(bytes, 32)]);

test("betaalbewijs: jpg, png, pdf, te groot, vermomd, vervangen en verwijderen via de echte route", async ({ page }) => {
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=open&munt=SRD");
  // Zonder heic maakt een iPhone zelf een jpg van de foto, en die kan de browser wel verkleinen.
  expect(await kiezer(page).getAttribute("accept")).not.toMatch(/hei[cf]/);
  const gestuurd: { lengte: number; type?: string }[] = [];
  page.on("request", (r) => r.url().endsWith("/api/betaling/bewijs") && gestuurd.push({ lengte: Number(r.headers()["content-length"] ?? r.postDataBuffer()?.length ?? 0) }));
  const blok = page.locator("#betaalbewijs");

  // Een pdf boven 4 MB gaat niet eens weg, een gewijzigd ander bestand weigert de server op de inhoud.
  await opgestart(page);
  await kiezer(page).setInputFiles({ name: "groot.pdf", mimeType: "application/pdf", buffer: pdf(4 * 1024 * 1024) });
  await expect(blok.getByRole("alert")).toContainText("Dit bestand is te groot.");
  await kiezer(page).setInputFiles({ name: "foto.heic", mimeType: "image/heic", buffer: Buffer.alloc(4 * 1024 * 1024 + 1) });
  await expect(blok.getByRole("alert")).toContainText("Dit bestand is te groot.");
  expect(gestuurd).toHaveLength(0);
  await kiezer(page).setInputFiles({ name: "bon.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<html><script>alert(1)</script></html>") });
  await expect(blok.getByRole("alert")).toContainText("Dit bestand kunnen we niet lezen.");
  expect(gestuurd).toHaveLength(1);
  await expect(page.getByText("11709898")).toBeVisible();

  // Een foto van een telefoon is te groot en wordt in de browser kleiner gemaakt.
  const groot = await foto(page, "image/jpeg", 3000, 2250, true);
  expect(groot.length).toBeGreaterThan(4 * 1024 * 1024);
  const verzoek = page.waitForRequest("**/api/betaling/bewijs");
  await kiezer(page).setInputFiles({ name: "IMG_0001.jpg", mimeType: "image/jpeg", buffer: groot });
  await verzoek;
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je betaalbewijs is binnen.");
  await expect(blok.getByText("Ontvangen. We controleren je betaling.")).toBeVisible();
  await expect(blok.getByText("IMG_0001.jpg")).toBeVisible();
  const maat = await blok.getByRole("img", { name: "Je betaalbewijs" }).evaluate(async (i: HTMLImageElement) => (await i.decode(), [i.naturalWidth, i.naturalHeight]));
  expect(maat).toEqual([2000, 1500]);
  await expect(page.getByText("Stuur betaalbewijs via WhatsApp")).toHaveCount(0);

  // Vervangen: png en pdf. Lukt het niet, dan blijft het vorige bewijs staan.
  await kiezer(page).setInputFiles({ name: "scherm.png", mimeType: "image/png", buffer: await foto(page, "image/png", 400, 800) });
  await expect(blok.getByText("scherm.png")).toBeVisible();
  await expect(blok.getByRole("button", { name: "Vervangen" })).toBeVisible();
  await page.route("**/api/betaling/bewijs", (r) => r.abort());
  await kiezer(page).setInputFiles({ name: "bon.pdf", mimeType: "application/pdf", buffer: pdf() });
  await expect(blok.getByRole("alert")).toContainText("Uploaden is niet gelukt.");
  await expect(blok.getByText("scherm.png")).toBeVisible();
  await page.unroute("**/api/betaling/bewijs");
  await kiezer(page).setInputFiles({ name: "bon.pdf", mimeType: "application/pdf", buffer: pdf() });
  await expect(blok.getByRole("link", { name: "Openen" })).toHaveAttribute("href", /^blob:/);

  await blok.getByRole("button", { name: "Verwijderen" }).click();
  await expect(blok.getByRole("button", { name: "Kies een bestand" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("ss_bewijs")))).toEqual([]);
});

test("een grote staande foto gaat meteen op maat het geheugen in en blijft recht", async ({ page }) => {
  await eigenAdres(page);
  await page.addInitScript(() => {
    const echt = window.createImageBitmap.bind(window) as (b: ImageBitmapSource, o?: ImageBitmapOptions) => Promise<ImageBitmap>;
    Object.assign(window, { maten: [], createImageBitmap: async (b: Blob, o?: ImageBitmapOptions) => {
      const beeld = await echt(b, o);
      (window as unknown as { maten: number[][] }).maten.push([beeld.width, beeld.height]);
      return beeld;
    } });
  });
  await page.goto("/bestelling/1?demo=open&munt=SRD");
  await opgestart(page);
  const groot = await foto(page, "image/jpeg", 2250, 3000, true);
  // Zoals een telefoon hem opslaat: liggend, met in de EXIF dat hij een kwartslag gedraaid hoort.
  const liggend = await foto(page, "image/jpeg", 3000, 2250, true);
  const exif = Buffer.from("ffe1002245786966000049492a00080000000100120103000100000006000000000000000000", "hex").subarray(0, 36);
  const gedraaid = Buffer.concat([liggend.subarray(0, 2), exif, liggend.subarray(2)]);
  for (const buffer of [groot, gedraaid]) {
    await page.goto("/bestelling/1?demo=open&munt=SRD");
    await opgestart(page);
    const verzoek = page.waitForRequest("**/api/betaling/bewijs");
    await kiezer(page).setInputFiles({ name: "IMG_0002.jpg", mimeType: "image/jpeg", buffer });
    await verzoek;
    expect(await page.evaluate(() => (window as unknown as { maten: number[][] }).maten)).toEqual([[1500, 2000]]);
  }
});

test("betaalbewijs: na een verbroken verbinding stuurt Opnieuw proberen hetzelfde bestand", async ({ page }) => {
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=open");
  await page.route("**/api/betaling/bewijs", (r) => r.abort());
  await opgestart(page);
  await kiezer(page).setInputFiles({ name: "bon.pdf", mimeType: "application/pdf", buffer: pdf() });
  await expect(page.locator("#betaalbewijs").getByRole("alert")).toContainText("Uploaden is niet gelukt.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
  await page.unroute("**/api/betaling/bewijs");
  await page.getByRole("button", { name: "Opnieuw proberen" }).click();
  await expect(page.getByText("bon.pdf")).toBeVisible();
  await expect(page.getByText("Ontvangen. We controleren je betaling.")).toBeVisible();
});

test("vervallen: terughalen brengt het betaalscherm terug, en anders zegt het scherm waarom niet", async ({ page }) => {
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=vervallen");
  await page.route("**/api/betaling/terughalen", (r) => r.fulfill({ status: 409, json: { ok: false, code: "ssc_restore_soldout", message: "Niet alles is nog op voorraad.", soldOut: ["Cooling Dekbed"] } }));
  await page.getByRole("button", { name: "Bestelling terughalen" }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText("Terughalen kan niet meer: Cooling Dekbed is niet meer op voorraad.");
  await page.unroute("**/api/betaling/terughalen");
  await page.getByRole("button", { name: "Bestelling terughalen" }).click();
  await expect(page.getByText("Je bestelling is terug.")).toBeVisible();
  await page.getByRole("radio", { name: /SRD/ }).check({ force: true });
  await expect(page.getByText("11709898")).toBeVisible();

  await page.goto("/bestelling/1?demo=vervallenlaat");
  await page.getByRole("button", { name: "Ik heb al betaald" }).click();
  await opgestart(page);
  await kiezer(page).setInputFiles({ name: "bon.pdf", mimeType: "application/pdf", buffer: pdf() });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je betaalbewijs is binnen.");
});

test("iemand anders betaalt: via de link, zonder iets over de klant of de producten", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=open");
  await page.getByRole("button", { name: "Laat iemand anders betalen" }).click();
  await expect(page.getByText("Link gekopieerd")).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/^http:\/\/localhost:\d+\/betalen\/1\?code=[0-9a-f]{24}$/);

  const html = await (await page.request.get(link)).text();
  expect(html).not.toMatch(/Jersey|Verenkussen|wc_order_|\/bestelling\//);
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Betaal voor bestelling #DEMO");
  await expect(page.getByText("Zet altijd het bestelnummer in de omschrijving.")).toBeVisible();
  await expect(page.getByText("11709898")).toBeVisible();
  await expect(page.getByRole("link", { name: /winkelmand|account|menu/i })).toHaveCount(0);
  await opgestart(page);
  await kiezer(page).setInputFiles({ name: "bon.png", mimeType: "image/png", buffer: await foto(page, "image/png", 300, 300) });
  await expect(page.getByText("Ontvangen. We controleren je betaling.")).toBeVisible();
  // Soms betaalt iemand in delen: de rekening blijft staan.
  await expect(page.getByText("11709898")).toBeVisible();

  for (const [demo, tekst] of [["betaald", "Deze bestelling is al betaald. Maak niets meer over."], ["vervallen", "Deze bestelling is vervallen. Maak niets meer over."], ["uitverkocht", "Deze bestelling is niet meer compleet op voorraad. Maak niets meer over."]]) {
    await page.goto(`/betalen/1?demo=${demo}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bestelling #DEMO");
    await expect(page.getByText(tekst)).toBeVisible();
    await expect(page.getByText(REKENING)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Bestelling terughalen" })).toHaveCount(0);
  }
  await page.goto("/betalen/1?demo=nietgevonden");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We kunnen deze bestelling niet tonen.");
  await expect(page.locator("main").getByRole("link", { name: "Naar de homepage" })).toHaveCount(0);
});
