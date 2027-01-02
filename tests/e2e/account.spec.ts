// Mijn account in de demo: de losse onderdelen op /ontwikkel/account en de hele reis op de echte pagina's.
// Meer dan één klant, storingen en verlopen sessies staan in account-sessies.spec.ts.
import { expect, test, type Page } from "@playwright/test";
import { eigenAdres, inloggen } from "./betaalreis";

// De site telt inlogpogingen per internetadres: zonder eigen adres loopt de derde run binnen tien minuten tegen die rem.
test.beforeEach(({ page }) => eigenAdres(page));

test("inloggen met een code via WhatsApp, met fouten onderweg", async ({ page }) => {
  await page.goto("/ontwikkel/account");
  await page.getByRole("button", { name: "Open inloggen" }).click();
  const d = page.getByRole("dialog");
  await d.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
  await expect(d.getByText("Vul een geldig nummer in.")).toBeVisible();
  await expect(d.getByText("Kom je er niet uit?")).toBeVisible();
  await d.getByLabel("WhatsApp nummer", { exact: true }).fill("8123456");
  await d.getByRole("button", { name: "Stuur code via WhatsApp" }).click();

  const code = d.getByLabel("Code", { exact: true });
  await expect(code).toBeFocused();
  await expect(d.getByText("We stuurden een code via WhatsApp naar +597 812 3456.")).toBeVisible();
  await expect(d.getByText(/Opnieuw sturen kan over/)).toBeVisible();
  await page.keyboard.type("111111");
  await page.keyboard.press("Enter");
  await expect(d.getByText("Deze code klopt niet. Probeer het opnieuw.")).toBeVisible();
  await expect(d.getByRole("button", { name: "Stuur opnieuw" })).toBeVisible({ timeout: 8000 });
  await code.fill("222222");
  await page.keyboard.press("Enter");
  await expect(d.getByText("Te veel pogingen. Vraag een nieuwe code aan.")).toBeVisible();
  await d.getByRole("button", { name: "Stuur nieuwe code" }).click();
  await expect(d.getByRole("button", { name: "Inloggen", exact: true })).toBeVisible();
  await code.fill("12 34-56");
  await d.getByRole("button", { name: "Inloggen" }).click();
  await expect(d).toBeHidden();
  await expect(page.getByText("Voorbeeld: ingelogd").first()).toBeVisible();
});

test("extra controle: bestelnummer fout, daarna via mail; en een nieuwe klant", async ({ page }) => {
  await page.goto("/ontwikkel/account");
  await page.getByRole("button", { name: "Open inloggen" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("WhatsApp nummer", { exact: true }).fill("8123456");
  await page.keyboard.press("Enter");
  await d.getByLabel("Code", { exact: true }).fill("333333");
  await page.keyboard.press("Enter");
  await expect(d.getByRole("heading")).toHaveText("Nog één controle");
  await d.getByRole("button", { name: "Vul een oud bestelnummer in" }).click();
  for (let i = 0; i < 3; i++) {
    await d.getByLabel("Bestelnummer").fill(`1${i}`);
    await d.getByRole("button", { name: "Controleer" }).click();
  }
  await expect(d.getByText("Te veel pogingen. Kies een andere manier.")).toBeVisible();
  await d.getByRole("button", { name: "Kies een andere manier" }).click();
  await expect(d.getByRole("button", { name: "Vul een oud bestelnummer in" })).toHaveCount(0);
  await d.getByRole("button", { name: "Stuur een code naar mijn e-mailadres" }).click();
  await d.getByLabel("E-mailadres").fill("ana@voorbeeld.sr");
  await d.getByRole("button", { name: "Stuur code per mail" }).click();
  await expect(d.getByText("Als dit adres bij ons bekend is, krijg je een code.")).toBeVisible();
  await d.getByLabel("Code", { exact: true }).fill("444444");
  await d.getByRole("button", { name: "Inloggen" }).click();
  await expect(d.getByRole("heading")).toHaveText("Hoe heet je?");
  await d.getByRole("button", { name: "Klaar" }).click();
  await expect(d.getByText("Vul je achternaam in.")).toBeVisible();
  await d.getByLabel("Voornaam").fill("Ana");
  await d.getByLabel("Achternaam").fill("Bos");
  await d.getByRole("button", { name: "Klaar" }).click();
  await expect(d).toBeHidden();
});

test("een nummer uit een ander land krijgt de code per mail", async ({ page }) => {
  await page.goto("/ontwikkel/account");
  await page.getByRole("button", { name: "Open inloggen" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Land van je telefoonnummer").selectOption("+32");
  await d.getByLabel("WhatsApp nummer", { exact: true }).fill("470123456");
  await expect(d.getByText("Voor dit nummer sturen we de code per mail.")).toBeVisible();
  await expect(d.getByRole("button", { name: "Stuur code via WhatsApp" })).toHaveCount(0);
  await d.getByLabel("E-mailadres").fill("an@voorbeeld.be");
  await page.keyboard.press("Enter");
  await d.getByLabel("Code", { exact: true }).fill("444444");
  await page.keyboard.press("Enter");
  // Het nummer is al bekend, dus dat vragen we niet nog eens.
  await expect(d.getByRole("heading")).toHaveText("Hoe heet je?");
});

test("punten inwisselen geeft een code, nummer wijzigen vraagt twee codes", async ({ page }) => {
  await page.goto("/ontwikkel/account");
  const punten = page.locator("#punten");
  await punten.getByRole("button", { name: "Inwisselen" }).click();
  await expect(page.getByRole("dialog").getByText("Je krijgt een code voor SRD 195 korting in onze winkel.")).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Inwisselen" }).click();
  await expect(punten.getByText("SS-7K3M-Q9PD")).toBeVisible();
  await expect(punten.getByText("Nog 53 punten tot je volgende korting.")).toBeVisible();

  const gegevens = page.locator("#gegevens");
  await gegevens.getByRole("button", { name: "Wijzig WhatsApp nummer" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Nieuw WhatsApp nummer").fill("8654321");
  await d.getByRole("button", { name: "Stuur codes via WhatsApp" }).click();
  await expect(d.getByRole("heading")).toHaveText("Vul je codes in");
  await d.getByLabel("Code op je nieuwe nummer").fill("123456");
  await d.getByLabel("Code op je oude nummer").fill("111111");
  await d.getByRole("button", { name: "Nummer wijzigen" }).click();
  await expect(d.getByText("Deze code klopt niet. Probeer het opnieuw.")).toBeVisible();
  await d.getByRole("button", { name: "Stuur de code per mail" }).click();
  await expect(d.getByLabel("Code uit je mail")).toBeVisible();
  await d.getByLabel("Code op je nieuwe nummer").fill("123456");
  await d.getByLabel("Code uit je mail").fill("123456");
  await d.getByRole("button", { name: "Nummer wijzigen" }).click();
  await expect(d).toBeHidden();

  await gegevens.getByLabel("Voornaam").fill("");
  await gegevens.getByRole("button", { name: "Opslaan" }).click();
  await expect(gegevens.getByText("Vul je voornaam in.")).toBeVisible();
  await gegevens.getByLabel("Voornaam").fill("Ana");
  await gegevens.getByRole("button", { name: "Opslaan" }).click();
  await expect(gegevens.getByText("Opgeslagen")).toBeVisible();
});
const geenOverloop = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), page.url()).toBeLessThanOrEqual(0);

for (const [breedte, hoogte] of [[390, 844], [768, 1024], [1440, 900]]) {
  test(`de hele reis op ${breedte} breed`, async ({ page }) => {
    await page.setViewportSize({ width: breedte, height: hoogte });
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await geenOverloop(page);
    await inloggen(page);
    await expect(page).toHaveURL("/account");
    await expect(page.getByText("320 punten", { exact: true })).toBeVisible();
    await geenOverloop(page);

    await page.getByRole("button", { name: "Inwisselen" }).click();
    const d = page.getByRole("dialog");
    await page.keyboard.press("Escape");
    await expect(d).toBeHidden();
    await expect(page.getByRole("button", { name: "Inwisselen" })).toBeFocused();
    await page.keyboard.press("Enter");
    await d.getByRole("button", { name: "Inwisselen" }).click();
    await expect(page.getByText("SS-DEMO-NEW")).toBeVisible();
    await expect(page.getByText("220 punten", { exact: true })).toBeVisible();
    await expect(page.getByText("Ingewisseld voor SRD 195 korting")).toBeVisible();

    const menu = page.getByRole("navigation", { name: "Mijn account" });
    await menu.getByRole("link", { name: "Bestellingen" }).click();
    await expect(page).toHaveURL("/account/bestellingen");
    const kaart = (n: number) => page.getByRole("region", { name: `Bestelling DEMO ${n}` });
    await expect(kaart(5).getByText("SRD 4.719 ($121)")).toBeVisible();
    await expect(kaart(4).getByText("100 punten gebruikt, SRD 195 korting")).toBeVisible();
    await expect(kaart(3).getByText("In de winkel")).toBeVisible();
    await expect(kaart(2).getByRole("link", { name: "Factuur downloaden" })).toHaveAttribute("href", "/api/account/factuur/2");
    // Vervallen en nog terug te halen: de winkel zegt of dat kan, de knop gaat naar het betaalscherm.
    await expect(kaart(6).getByText("Deze bestelling is vervallen.")).toBeVisible();
    await expect(kaart(6).getByRole("link", { name: "Bestelling terughalen" })).toHaveAttribute("href", /^\/bestelling\/6\?key=/);
    // Er staan er vijf tegelijk; de oudste komt na Toon meer en is te oud om terug te halen.
    await expect(kaart(1)).toHaveCount(0);
    await page.getByRole("link", { name: "Toon meer" }).click();
    await expect(kaart(1).getByText("Deze bestelling is vervallen.")).toBeVisible();
    await expect(kaart(1).getByRole("link", { name: "Bestelling terughalen" })).toHaveCount(0);
    await geenOverloop(page);
    await kaart(5).getByRole("link", { name: "Nu betalen" }).click();
    await expect(page).toHaveURL(/\/bestelling\/5\?key=/);
    await page.goBack();
    await expect(kaart(5)).toBeVisible();
    await kaart(6).getByRole("link", { name: "Bestelling terughalen" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je bestelling is vervallen.");
    await page.getByRole("button", { name: "Bestelling terughalen" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
    await page.goBack();

    await menu.getByRole("link", { name: "Gegevens" }).click();
    await page.getByLabel("Achternaam").fill("");
    await page.getByRole("button", { name: "Opslaan" }).click();
    await expect(page.getByText("Vul je achternaam in.")).toBeVisible();
    await expect(page.getByLabel("Achternaam")).toBeFocused();
    await page.getByLabel("Achternaam").fill("Bos");
    await page.getByRole("button", { name: "Opslaan" }).click();
    await expect(page.getByText("Opgeslagen")).toBeVisible();
    await geenOverloop(page);

    await menu.getByRole("button", { name: "Uitloggen" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
    await expect(page).toHaveURL("/account");
  });
}

test("pop-up in de kop: je blijft waar je bent, met je winkelmand, en de focus komt terug", async ({ page }) => {
  await page.goto("/veelgestelde-vragen");
  await page.evaluate(() => void ((window as unknown as { merk: number }).merk = 1));
  const poppetje = page.locator("header").getByRole("link", { name: "Mijn account", exact: true });
  await poppetje.click();
  const d = page.getByRole("dialog");
  await expect(d.getByLabel("WhatsApp nummer", { exact: true })).toBeFocused();
  // De focus blijft in de pop-up.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(d).toBeHidden();
  await expect(poppetje).toBeFocused();

  await page.keyboard.press("Enter");
  await inloggen(d);
  await expect(d.getByRole("heading")).toHaveText("Je bent ingelogd");
  await expect(page).toHaveURL("/veelgestelde-vragen");
  expect(await page.evaluate(() => "merk" in window)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(poppetje).toBeFocused();

  // Nu is het een gewone link.
  await poppetje.click();
  await expect(page).toHaveURL("/account");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
});

test("nieuwe klant en extra controle, op de echte pagina met het toetsenbord", async ({ page }) => {
  await page.goto("/account");
  await page.getByRole("button", { name: "Liever per mail" }).click();
  await page.getByLabel("E-mailadres").fill("nieuw@example.com");
  await page.keyboard.press("Enter");
  const code = page.getByLabel("Code", { exact: true });
  await expect(code).toBeFocused();
  await expect(code).toHaveAttribute("autocomplete", "one-time-code");
  // Plakken, met een spatie ertussen.
  await code.evaluate((el: HTMLInputElement) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, "123 456");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(code).toHaveValue("123456");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vul je nummer in");
  // Na een stap gaat de focus naar de kop (net na het tekenen, dus even wachten), het veld is één tab verder.
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe("Vul je nummer in");
  await page.getByLabel("WhatsApp nummer", { exact: true }).fill("8123456");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Hoe heet je?");
  await page.getByLabel("Voornaam").fill("Ana");
  await page.getByLabel("Achternaam").fill("Bos");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");

  await page.getByRole("button", { name: "Uitloggen" }).click();
  await page.getByRole("button", { name: "Liever per mail" }).click();
  await page.getByLabel("E-mailadres").fill("bewijs@example.com");
  await page.keyboard.press("Enter");
  await code.fill("123456");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nog één controle");
  await page.getByRole("button", { name: "Vul een oud bestelnummer in" }).click();
  await page.getByLabel("Bestelnummer").fill("#12345");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
});

test("oude adressen gaan naar Mijn account, zonder wat erachter stond", async ({ page, request }) => {
  for (const [oud, nieuw] of [["/account/registreren", "/account"], ["/account/wachtwoord?login=iemand&key=geheim", "/account"], ["/account/bestellingen/5", "/account/bestellingen"]]) {
    const r = await request.get(oud, { maxRedirects: 0 });
    expect([r.status(), r.headers().location], oud).toEqual([308, nieuw]);
  }
  // Een adres om naar terug te gaan wordt nergens gelezen.
  await page.goto("/account?next=https://example.com&redirect=//example.com");
  await inloggen(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
  expect(new URL(page.url()).hostname).toBe("localhost");
});

test("traag internet: wie al typt en verstuurt voor het script er is, verliest niets", async ({ page }) => {
  let los = () => {};
  const klaar = new Promise<void>((r) => (los = r));
  await page.route(/\/_next\/static\/.*\.js/, async (r) => {
    await klaar;
    await r.continue();
  });
  await page.goto("/account", { waitUntil: "commit" });
  const veld = page.getByLabel("WhatsApp nummer", { exact: true });
  await veld.fill("8123456");
  await veld.press("Enter");
  los();
  await expect(page.getByText("We stuurden een code via WhatsApp naar +597 812 3456.")).toBeVisible();
  await expect(page).toHaveURL("/account");
});

test("geen verspringing bij het laden, tikvlakken van 44 en tekst van 16", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    (window as unknown as { cls: number }).cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => ((window as unknown as { cls: number }).cls += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
  });
  const meet = async () => {
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => (window as unknown as { cls: number }).cls), page.url()).toBeLessThan(0.01);
    const klein = await page.locator("main :is(a, button, input, select):visible").evaluateAll((els) =>
      els
        .map((el) => {
          const r = el.getBoundingClientRect();
          const na = getComputedStyle(el, "::after");
          const extra = na.content !== "none" && na.position === "absolute" ? -2 * parseFloat(na.top || "0") : 0;
          return [el.textContent?.trim() || el.getAttribute("aria-label") || el.tagName, Math.round(r.height + Math.max(0, extra))] as const;
        })
        .filter(([, h]) => h < 44),
    );
    expect(klein, page.url()).toEqual([]);
    expect(await page.locator("main input:visible").evaluateAll((v) => v.map((i) => parseFloat(getComputedStyle(i).fontSize)).filter((n) => n < 16))).toEqual([]);
  };
  await page.goto("/account");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Inloggen");
  await meet();
  await inloggen(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
  for (const adres of ["/account", "/account/bestellingen", "/account/gegevens"]) {
    await page.goto(adres);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mijn account");
    await meet();
  }
});
