// De reis van een klant, met alles wat hem kan laten vastlopen: herladen, de terugknop, twee tabbladen, alleen een toetsenbord,
// een klein of ingezoomd scherm en een browser zonder JavaScript. Alles in de demo; de winkel zelf zit in qa-winkel.spec.ts.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { bedienbaar, bestelknop, eigenAdres, foto, KUSSEN, naarAfrekenen, vulIn } from "./betaalreis";
import { BREEDTES, PRIVE, WINKEL } from "./qa-paginas";

const LAKENSET = "/product/signature-4-delige-beddengoedset-desert-brown";
const open = (page: Page) => page.locator("dialog[open]");
const mandknop = (page: Page) => page.locator("header").getByRole("button", { name: /^Winkelmand/ });

/** Ligt er iets over het midden van dit element heen, of staat het buiten beeld? */
const teZien = (l: Locator) =>
  l.evaluate((e) => {
    const r = e.getBoundingClientRect();
    const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!x && (x === e || e.contains(x) || x.contains(e));
  });

for (const [width, height] of BREEDTES) {
  test.describe(`${width} breed`, () => {
    test.use({ viewport: { width, height } });

    test("een leeg formulier versturen: het eerste foute veld is echt te zien", async ({ page }) => {
      await naarAfrekenen(page);
      await bestelknop(page).click();
      await expect(page.getByLabel("Voornaam")).toBeFocused();
      await page.waitForTimeout(600);
      expect(await teZien(page.getByLabel("Voornaam")), "het veld met de focus ligt achter de vaste kop").toBe(true);
    });

    test("een fout in het laatste veld: de focus gaat erheen en het veld is te zien", async ({ page }) => {
      await naarAfrekenen(page);
      await vulIn(page);
      await page.getByLabel("E-mailadres").fill("ana");
      await bestelknop(page).click();
      await expect(page.getByLabel("E-mailadres")).toBeFocused();
      await page.waitForTimeout(600);
      expect(await teZien(page.getByLabel("E-mailadres"))).toBe(true);
      await expect(page.getByText("Vul een geldig e-mailadres in.")).toBeVisible();
      // Wat goed was blijft staan.
      await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
    });

    test("foute code: meteen de goede code typen werkt", async ({ page }) => {
      await eigenAdres(page);
      await page.goto("/account");
      await page.getByLabel("WhatsApp nummer", { exact: true }).fill("8000011");
      await page.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
      const code = page.getByLabel("Code", { exact: true });
      await expect(code).toBeVisible();
      await code.pressSequentially("000000");
      await page.getByRole("button", { name: "Inloggen", exact: true }).click();
      await expect(page.getByText("Deze code klopt niet. Probeer het opnieuw.")).toBeVisible();
      await expect(code).toBeFocused();
      // De zes vakjes zijn vol: zonder leegmaken of selecteren verdwijnt elk cijfer dat de klant typt.
      await page.keyboard.type("123456");
      await expect(code).toHaveValue("123456");
    });

    test("elk venster gaat dicht met Escape en de focus komt terug op de knop", async ({ page }) => {
      await page.goto(LAKENSET);
      await page.waitForLoadState("networkidle");
      const proef = async (knop: Locator) => {
        await knop.focus();
        await page.keyboard.press("Enter");
        await expect(open(page)).toBeVisible();
        expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
        // Tab blijft in het venster.
        for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
        expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
        await page.keyboard.press("Escape");
        await expect(open(page)).toHaveCount(0);
        await expect(knop).toBeFocused();
      };
      await proef(mandknop(page));
      await proef(page.getByRole("button", { name: "Maathulp" }));
      await proef(page.getByRole("button", { name: /^Verdien/ }));
      await proef(page.getByRole("button", { name: /^Vergroot foto 1/ }));
      if (width < 1000) await proef(page.getByRole("button", { name: "Menu openen" }));
      else {
        await proef(page.locator("header").getByRole("link", { name: "Zoeken" }));
        await proef(page.locator("header").getByRole("link", { name: "Mijn account" }));
      }
    });

    test("winkelmand en formulier overleven herladen, weggaan en de terugknop", async ({ page }) => {
      await naarAfrekenen(page);
      await vulIn(page);
      await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
      await page.getByLabel("Straat en huisnummer").fill("Voorbeeldstraat 1");
      await page.getByRole("radio", { name: /USD/ }).check({ force: true });
      const klopt = async () => {
        await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
        await expect(page.getByLabel("E-mailadres")).toHaveValue("ana@example.com");
        await expect(page.getByLabel("Straat en huisnummer")).toHaveValue("Voorbeeldstraat 1");
        await expect(page.getByRole("radio", { name: /USD/ })).toBeChecked();
        await expect(mandknop(page)).toContainText("1");
      };
      await page.reload();
      await klopt();
      await page.goto("/contact");
      await page.goBack();
      await klopt();
    });

    test("na het bestellen: terug geeft een lege mand, vooruit en herladen weer het betaalscherm", async ({ page }) => {
      await naarAfrekenen(page);
      await vulIn(page);
      await bestelknop(page).click();
      await page.waitForURL(/\/bestelling\//);
      const h1 = page.getByRole("heading", { level: 1 });
      await expect(h1).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
      await page.goBack();
      await expect(h1).toHaveText("Je winkelmand is leeg");
      await page.goForward();
      await expect(h1).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
      await page.reload();
      await expect(h1).toHaveText("Je bestelling is ontvangen, maar nog niet betaald.");
    });

    test("400 procent zoom: alleen verticaal schuiven (WCAG 1.4.10), en ook op 720", async ({ page }) => {
      test.setTimeout(120_000);
      // 1280 breed op 400 procent is 320; 1440 op 200 procent is 720.
      await page.setViewportSize({ width: width === 390 ? 320 : 720, height: 640 });
      const breedte = page.viewportSize()!.width;
      for (const [naam, pad] of [...WINKEL, ...PRIVE]) {
        await page.goto(pad);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${naam} op ${breedte}`).toBeLessThanOrEqual(breedte);
      }
      await naarAfrekenen(page);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), "afrekenen").toBeLessThanOrEqual(breedte);
      await mandknop(page).click();
      await expect(open(page).getByRole("button", { name: "Verwijderen" }).or(open(page).getByText("Verwijderen")).first()).toBeVisible();
      expect.soft(await open(page).evaluate((d) => d.scrollWidth <= d.clientWidth + 1), "winkelmand").toBe(true);
    });
  });
}

for (const [width, height] of BREEDTES) test(`tikvlakken van minstens 44, op elke pagina, ${width} breed`, async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width, height });
  for (const [naam, pad] of [...WINKEL, ...PRIVE]) {
    await page.goto(pad);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const klein = await page.locator("a, button, select, summary, input").evaluateAll((v) =>
      v
        .filter((e) => {
          const r = e.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || getComputedStyle(e).visibility === "hidden" || getComputedStyle(e).opacity === "0") return false;
          // Een link midden in een zin mag de hoogte van de regel hebben; een vergroot tikvlak zit in ::after of ::before.
          if (e.tagName === "A" && e.closest("p")) return false;
          const extra = [e, ...((e as HTMLInputElement).labels ?? [])].flatMap((v) => ["::after", "::before"].map((p) => getComputedStyle(v, p))).filter((s) => s.content !== "none" && s.position === "absolute").map((s) => ({ width: parseFloat(s.width), height: parseFloat(s.height) }));
          // Bij een vakje of bolletje is het hele label het tikvlak.
          const vlakken = [r, ...extra, ...[...((e as HTMLInputElement).labels ?? [])].map((l) => l.getBoundingClientRect())];
          return !vlakken.some((v) => v.height >= 43.5 && v.width >= 43.5);
        })
        .map((e) => `${(e.getAttribute("aria-label") || e.textContent || (e as HTMLInputElement).name).trim().slice(0, 40)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
    );
    expect.soft(klein, naam).toEqual([]);
  }
});

test("twee tabbladen: de winkelmand loopt gelijk en een bestelling maakt hem in beide leeg", async ({ page, context }) => {
  await naarAfrekenen(page);
  const ander = await context.newPage();
  await ander.goto("/product/hotel-verenkussen");
  await expect(mandknop(ander)).toContainText("1");
  await ander.locator("main").getByRole("button", { name: /^In winkelmand/ }).first().click();
  await expect(mandknop(ander)).toContainText("2");
  await expect(mandknop(page)).toContainText("2");
  await expect(bestelknop(page)).toContainText("SRD 3.744");
  await vulIn(page);
  await bestelknop(page).click();
  await page.waitForURL(/\/bestelling\//);
  await expect(mandknop(ander)).not.toContainText(/\d/);
});

test("aanbevelingen tonen nooit een product dat al in de mand ligt, ook niet in een andere kleur (overdracht 7.1)", async ({ page }) => {
  await page.goto("/product/hoeslaken-jersey-wit");
  await page.waitForLoadState("networkidle");
  await page.locator("main select").first().selectOption({ index: 3 });
  await page.locator("main").getByRole("button", { name: /^In winkelmand/ }).first().click();
  await open(page).getByRole("button", { name: "Naar winkelmand" }).click();
  await expect(open(page).getByText("Past hier goed bij")).toBeVisible();
  const na = (await open(page).innerText()).split("Past hier goed bij")[1];
  expect(na, "een tweede Jersey hoeslaken bij een Jersey hoeslaken").not.toContain("Jersey hoeslaken");
});

test("productpagina: wat in de mand ligt staat niet bij de aanbevelingen, ook niet in een andere kleur of maat", async ({ page }) => {
  // Onder een kussen staat "Combineer met percale katoen dekbedset", en onder een lakenset staan een dekbed en kussens.
  const sluit = async () => {
    await expect(open(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(open(page)).toHaveCount(0);
  };
  const ook = page.getByRole("region", { name: "Andere klanten bekijken ook" });
  await page.goto("/product/hotel-verenkussen");
  const combineer = page.getByRole("link", { name: /^Combineer met percale katoen dekbedset/ });
  await expect(combineer).toBeVisible();
  const kaarten = await ook.getByRole("link").evaluateAll((v) => v.map((a) => a.getAttribute("href")!));
  expect(kaarten.length).toBeGreaterThanOrEqual(3);
  await page.goto("/product/deluxe-katoen-percale-dekbedset");
  await page.locator("main").getByRole("button", { name: /^In winkelmand/ }).first().click();
  await sluit();
  await page.goto("/product/hotel-verenkussen");
  await expect(combineer).toBeHidden();
  // Leg alles uit de rij in de mand: dan verdwijnt elk kaartje, en met het laatste ook de kop.
  for (const [i, href] of kaarten.entries()) {
    await page.goto(href);
    await page.locator("main").getByRole("button", { name: /^In winkelmand/ }).first().click();
    await sluit();
    await page.goto("/product/hotel-verenkussen");
    await expect(page.locator(`main section a[href="${href}"]`)).toBeHidden();
    if (i < kaarten.length - 1) await expect(ook).toBeVisible();
  }
  await expect(ook).toBeHidden();
});

test("elke schuifrij is met het toetsenbord te bereiken en te bedienen", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  let los = 0;
  for (const [naam, pad] of [...WINKEL, ...PRIVE]) {
    await page.goto(pad);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    const lees = () => page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main *")]
        .filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth - e.clientWidth > 4 && e.checkVisibility())
        .map((e, i) => {
          e.dataset.proefrij = String(i);
          return { nr: i, zelf: e.tabIndex === 0, erin: !!e.querySelector("a[href], button, input, select, summary"), naam: e.getAttribute("aria-label") };
        }),
    );
    // De rij krijgt zijn tabstop zodra de pagina werkt.
    await expect.poll(async () => (await lees()).filter((r) => !r.zelf && !r.erin), { message: `${naam}: rijen waar Tab niet komt` }).toEqual([]);
    for (const r of await lees()) {
      if (!r.zelf) continue;
      los++;
      expect.soft(r.naam, `${naam}: rij ${r.nr} heeft een naam`).toBeTruthy();
      const rij = page.locator(`[data-proefrij="${r.nr}"]`);
      await rij.focus();
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => rij.evaluate((e) => e.scrollLeft), { message: `${naam}: pijl naar rechts in ${r.naam}` }).toBeGreaterThan(4);
    }
  }
  expect(los).toBeGreaterThan(3);
});

test("alleen met het toetsenbord: van product tot betaalscherm", async ({ page }) => {
  await eigenAdres(page);
  await page.goto("/product/hotel-verenkussen");
  await expect(page.locator("main").getByRole("button", { name: /^In winkelmand/ }).first()).toBeVisible();
  const naar = async (naam: RegExp, hoogstens: number) => {
    for (let i = 0; i < hoogstens; i++) {
      await page.keyboard.press("Tab");
      const nu = await page.evaluate(() => {
        const e = document.activeElement as HTMLInputElement;
        const s = getComputedStyle(e);
        return { naam: (e.getAttribute("aria-label") || e.labels?.[0]?.textContent || e.textContent || "").trim(), ring: e === document.body || e.type === "radio" || e.type === "checkbox" || s.outlineStyle !== "none" || s.boxShadow !== "none" };
      });
      expect.soft(nu.ring, `zichtbare focus op ${nu.naam.slice(0, 40)}`).toBe(true);
      if (naam.test(nu.naam)) return;
    }
    throw new Error(`${naam} niet bereikt met ${hoogstens} keer Tab`);
  };
  await naar(/^In winkelmand/, 30);
  await page.keyboard.press("Enter");
  await expect(open(page)).toBeVisible();
  await naar(/^Naar winkelmand/, 6);
  await page.keyboard.press("Enter");
  await naar(/^Afrekenen/, 20);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/afrekenen/);
  await bedienbaar(page);
  await expect(page.getByLabel("Voornaam")).toBeVisible();
  await naar(/^Voornaam/, 40);
  await page.keyboard.type("Ana");
  await naar(/^Achternaam/, 1);
  await page.keyboard.type("Bos");
  await naar(/^Telefoonnummer/, 2);
  await page.keyboard.type("8123456");
  await naar(/^E-mailadres/, 1);
  await page.keyboard.type("ana@example.com");
  await naar(/^Bestel/, 2);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/bestelling\//);
  // Eerst de bestelling in beeld: wie eerder op Tab drukt loopt langs een pagina die er nog niet is.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/nog niet betaald/);
  await naar(/^Kopieer/, 40);
});

test("megamenu met het toetsenbord: openen, erin, Escape en terug op de knop", async ({ page }) => {
  await page.goto("/");
  const knop = page.locator("header nav").getByRole("button", { name: "Kussens" });
  await knop.focus();
  await page.keyboard.press("Enter");
  await expect(knop).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => !!document.activeElement?.closest("header"))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(knop).toHaveAttribute("aria-expanded", "false");
  await expect(knop).toBeFocused();
});

test("het privacybeleid is te vinden vanaf de plek waar gegevens gevraagd worden", async ({ page }) => {
  await naarAfrekenen(page);
  await expect(page.locator("a[href='/privacybeleid']").first()).toBeAttached();
});

test.describe("zonder JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  test("bladeren, prijzen, vragen en contact blijven leesbaar", async ({ page }) => {
    for (const [pad, tekst] of [
      ["/", "Hotel Verenkussen"],
      ["/hoofdkussens", "1.872"],
      ["/product/hotel-verenkussen", "$48"],
      ["/contact", "468 000"],
      ["/veelgestelde-vragen", "Hoe bestel ik?"],
      ["/recensies", "Max Karto"],
    ]) {
      await page.goto(pad);
      await expect(page.locator("main").getByText(tekst).filter({ visible: true }).first(), pad).toBeVisible();
    }
  });
  test("afrekenen, account en betaalscherm zeggen wat de klant kan doen", async ({ page }) => {
    for (const pad of ["/afrekenen", "/account", "/bestelling/1?demo=open&munt=SRD", "/betalen/1?demo=open"]) {
      await page.goto(pad);
      expect.soft(await page.locator("body").innerText(), pad).toMatch(/JavaScript|468 000|WhatsApp/);
      // De tekst staat wel in de HTML (met JavaScript is hij er nodig tot de gegevens er zijn), maar zonder JavaScript ziet en hoort niemand hem.
      await expect.soft(page.getByText("Even geduld").filter({ visible: true }), pad).toHaveCount(0);
      await expect.soft(page.getByText(/Bel 468 000, WhatsApp ons of kom langs in de winkel\./).filter({ visible: true }), pad).toHaveCount(1);
    }
  });
});

test("betaalbewijs als heic en webp: aangenomen en te zien", async ({ page }) => {
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=open&munt=SRD");
  const stuur = async (name: string, mimeType: string, buffer: Buffer) => {
    const kiezer = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /Kies een bestand|Opnieuw proberen|Vervangen|Ander bestand/ }).first().click();
    await (await kiezer).setFiles({ name, mimeType, buffer });
  };
  // Een browser kan een HEIC van een iPhone meestal niet tonen; de winkel neemt hem wel aan.
  await stuur("IMG_0001.HEIC", "image/heic", Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic"), Buffer.alloc(200)]));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je betaalbewijs is binnen.");
  await expect(page.getByText("IMG_0001.HEIC")).toBeVisible();
  const png = await foto(page, "image/png", 300, 300);
  const webp = Buffer.from(
    await page.evaluate(async (b64) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const doek = document.createElement("canvas");
      doek.width = bitmap.width;
      doek.height = bitmap.height;
      doek.getContext("2d")!.drawImage(bitmap, 0, 0);
      return doek.toDataURL("image/webp").split(",")[1];
    }, png.toString("base64")),
    "base64",
  );
  await stuur("bon.webp", "image/webp", webp);
  await expect(page.getByText(/^bon\.(webp|jpg)$/)).toBeVisible();
});

test("aantal in de winkelmand: hoger, lager, verwijderen en dan leeg", async ({ page }) => {
  await naarAfrekenen(page, [KUSSEN]);
  await mandknop(page).click();
  const venster = open(page);
  await venster.getByRole("button", { name: /meer|hoger|verhogen/i }).first().click();
  await expect(venster.getByText("SRD 3.744").first()).toBeVisible();
  await venster.getByRole("button", { name: /minder|lager|verlagen/i }).first().click();
  await expect(venster.getByText("SRD 1.872").first()).toBeVisible();
  await venster.getByRole("button", { name: /Verwijder/ }).first().click();
  await expect(venster.getByText(/winkelmand is leeg|nog niets/i).first()).toBeVisible();
});

test("link voor iemand anders: mag de browser niet kopiëren, dan blijft de link staan om zelf over te nemen", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("nee")) } }));
  await eigenAdres(page);
  await page.goto("/bestelling/1?demo=open&munt=SRD");
  await page.getByRole("button", { name: "Laat iemand anders betalen" }).click();
  await expect(page.getByText(/\/betalen\/1/)).toBeVisible();
  // Overtypen of lang indrukken duurt langer dan tweeënhalve seconde.
  await page.waitForTimeout(3500);
  await expect(page.getByText(/\/betalen\/1/)).toBeVisible({ timeout: 500 });
});
