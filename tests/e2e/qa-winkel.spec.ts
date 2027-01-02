// De site BUITEN de demo, tegen een nagebootste winkel (tests/hulp/qa-winkel.ts). Alles wat een echte bestelling vraagt: bestellen,
// storingen, betalen door de klant en door iemand anders, het bewijs, inloggen. Draaien met: node scripts/qa.mts
import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import type { Bestelling, Staat } from "../hulp/qa-winkel";
import { bestelknop, eigenAdres, foto, KUSSEN, melding, naarAfrekenen, vulIn as vulStandaardIn } from "./betaalreis";

test.skip(process.env.QA !== "1", "alleen via scripts/qa.mts");
test.use({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
test.describe.configure({ mode: "default" });

const STUUR = process.env.QA_STUUR ?? "http://127.0.0.1:3297";
const post = async (pad: string, body: unknown = {}) => (await fetch(STUUR + pad, { method: "POST", body: JSON.stringify(body) })).json();
const zet = (s: Partial<Staat>) => post("/zet", s);
const staat = async () => (await (await fetch(`${STUUR}/staat`)).json()) as Staat;
const maak = async (b: Partial<Bestelling> = {}) => (await post("/bestelling", b)) as Bestelling;
const wijzig = (id: number, b: Partial<Bestelling>) => post("/bestelling", { ...b, id });
const klantLink = (o: Bestelling) => `/bestelling/${o.id}?key=${o.key}&munt=SRD`;
const betaalLink = (o: Bestelling) => `/betalen/${o.id}?code=${o.code}`;
const h1 = (page: Page) => page.getByRole("heading", { level: 1 });
const OPEN = "Je bestelling is ontvangen, maar nog niet betaald.";
const GEHEIM = /Geheimevoornaam|Geheimeachternaam|Geheimestraat|geheim@|8000099|Jersey|Verenkussen|wc_order_/;

const kies = async (page: Page, bestand: { name: string; mimeType: string; buffer: Buffer }) => {
  const kiezer = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /Kies een bestand|Opnieuw proberen|Vervangen|Ander bestand/ }).first().click();
  await (await kiezer).setFiles(bestand);
};
/** De site laat vijf pogingen per uur toe met hetzelfde mailadres of nummer: elke test is dus een andere klant. */
async function vulIn(page: Page) {
  const nr = Math.floor(Math.random() * 9000 + 1000);
  await vulStandaardIn(page);
  await page.getByRole("textbox", { name: "Telefoonnummer" }).fill(`800${nr}`);
  await page.getByLabel("E-mailadres").fill(`klant${nr}@example.com`);
}
const PDF = { name: "bon.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\nbon") };
const inloggen = async (page: Page, nummer: string) => {
  await page.goto("/account");
  await page.getByLabel("WhatsApp nummer", { exact: true }).fill(nummer);
  await page.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
  await page.getByLabel("Code", { exact: true }).fill("123456");
  await page.getByRole("button", { name: "Inloggen", exact: true }).click();
};

/** Adressen buiten deze computer die de site wilde openen. De bouw is een echte productiebouw: meten mag hier nooit doorgaan. */
let naarBuiten: string[] = [];
test.beforeEach(async ({ page }) => {
  await post("/nul");
  naarBuiten = [];
  await page.context().route((u) => /^https?:$/.test(u.protocol) && !["localhost", "127.0.0.1"].includes(u.hostname), (r) => {
    naarBuiten.push(r.request().url());
    return r.abort();
  });
  await eigenAdres(page);
});

test.describe("bestellen", () => {
  test("ophalen: één bestelling in de winkel, betaalscherm met het echte nummer, tot en met betaald", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\/\d+\?key=/);
    await expect(h1(page)).toHaveText(OPEN);
    const { bestellingen } = await staat();
    expect(bestellingen).toHaveLength(1);
    const [o] = bestellingen;
    expect(o.total).toBe(4800);
    expect(["pending", "on-hold"]).toContain(o.status);
    await expect(page.getByText(`Bestelnummer #${o.id}`)).toBeVisible();
    await expect(page.getByText(`Bestelling ${o.id}`, { exact: true })).toBeVisible();
    await expect(page.getByText("SRD 1.872").first()).toBeVisible();
    // Buiten de demo nergens het woord demo.
    expect(await page.locator("body").innerText()).not.toMatch(/demo/i);
    // WhatsApp: het echte nummer, nooit een rekening.
    const wa = decodeURIComponent((await page.getByRole("link", { name: "Stuur betaalbewijs via WhatsApp" }).getAttribute("href")) ?? "");
    expect(wa).toContain("wa.me/31850602269");
    expect(wa).toContain(String(o.id));
    expect(wa).not.toMatch(/1170\d{4}/);
    await kies(page, PDF);
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
    expect((await staat()).bestellingen[0].proofs).toHaveLength(1);
    await page.reload();
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
    await wijzig(o.id, { status: "processing" });
    await page.reload();
    await expect(h1(page)).toHaveText("Je betaling is ontvangen. Bedankt!");
    await expect(page.getByText(/1170\d{4}/)).toHaveCount(0);
  });

  test("bezorgen: het tarief van de winkel zit in het totaal en het adres gaat mee", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
    await page.getByLabel("Straat en huisnummer").fill("Voorbeeldstraat 1");
    await page.getByRole("radio", { name: /USD/ }).check({ force: true });
    await expect(bestelknop(page)).toContainText("$58");
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\//);
    await expect(page.getByText("11709928")).toBeVisible();
    await expect(page.getByText(/We bezorgen|bezorgen we je bestelling op zaterdag/)).toBeVisible();
    const [o] = (await staat()).bestellingen;
    expect([o.total, o.shipping]).toEqual([5800, 1000]);
    expect(JSON.stringify(o.billing)).toContain("Voorbeeldstraat 1");
  });

  test("antwoord kwijt: de klant leest dat hij niets moet betalen, en opnieuw drukken geeft dezelfde bestelling", async ({ page }) => {
    await zet({ verliesBestelling: 1 });
    await naarAfrekenen(page);
    await vulIn(page);
    await bestelknop(page).click();
    await expect.poll(async () => page.url().includes("/bestelling/") || (await melding(page).isVisible()), { timeout: 25_000 }).toBe(true);
    if (!page.url().includes("/bestelling/")) {
      await expect(melding(page)).toContainText(/Betaal (nog )?niets/);
      await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
      await bestelknop(page).click();
      await page.waitForURL(/\/bestelling\//);
    }
    await expect(h1(page)).toHaveText(OPEN);
    expect((await staat()).bestellingen).toHaveLength(1);
  });

  test("dubbel klikken en herladen tijdens een trage winkel: één bestelling", async ({ page }) => {
    await zet({ traagBestellen: 3000 });
    await naarAfrekenen(page);
    await vulIn(page);
    await page.waitForTimeout(3300);
    await bestelknop(page).dblclick();
    await page.waitForTimeout(1200);
    await page.reload();
    await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
    await bestelknop(page).click();
    await expect.poll(async () => page.url().includes("/bestelling/") || (await melding(page).isVisible()), { timeout: 25_000 }).toBe(true);
    if (!page.url().includes("/bestelling/")) {
      await expect(melding(page)).toBeVisible();
      await bestelknop(page).click();
      await page.waitForURL(/\/bestelling\//, { timeout: 20_000 });
    }
    expect((await staat()).bestellingen).toHaveLength(1);
  });

  test("prijs gewijzigd tijdens het invullen: nieuw bedrag zien, zelf bevestigen", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await zet({ artikel: { [KUSSEN.variationId]: { price: "50.00", regular_price: "50.00" } } });
    await bestelknop(page).click();
    await expect(melding(page)).toContainText("Het totaalbedrag is gewijzigd.");
    await expect(bestelknop(page)).toContainText("SRD 1.950");
    expect((await staat()).bestellingen).toHaveLength(0);
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\//);
    expect((await staat()).bestellingen[0].total).toBe(5000);
  });

  test("uitverkocht tijdens het invullen: naam van het product, en de gegevens blijven", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await zet({ artikel: { [KUSSEN.variationId]: { stock_status: "outofstock" } } });
    await bestelknop(page).click();
    await expect(melding(page)).toContainText("Hotel Verenkussen is niet (genoeg) op voorraad.");
    await expect(page.getByLabel("E-mailadres")).toHaveValue(/@example\.com$/);
    expect((await staat()).bestellingen).toHaveLength(0);
  });

  test("de winkel ligt plat: duidelijke zin, niets kwijt, en daarna lukt het alsnog", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await zet({ plat: true });
    await bestelknop(page).click();
    await expect(melding(page)).toContainText(/WhatsApp|opnieuw/, { timeout: 25_000 });
    await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
    await zet({ plat: false });
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\//, { timeout: 25_000 });
    expect((await staat()).bestellingen).toHaveLength(1);
  });

  test("bezorgen staat uit in de winkel: geen bestelling zonder bevestigd tarief", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
    await page.getByLabel("Straat en huisnummer").fill("Voorbeeldstraat 1");
    await zet({ bezorg: null });
    await bestelknop(page).click();
    await expect(melding(page)).toContainText("Bezorgen is op dit moment niet beschikbaar. Kies ophalen");
    await page.getByRole("radio", { name: /Ophalen/ }).check({ force: true });
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\//);
  });

  test("robots: lokveld, te snel, vervalst bewijs en een vreemde herkomst maken nooit een bestelling", async ({ page }) => {
    await naarAfrekenen(page);
    await vulIn(page);
    let gevangen: Record<string, unknown> = {};
    await page.route("**/api/checkout", async (r) => {
      gevangen = r.request().postDataJSON();
      await r.abort();
    });
    await bestelknop(page).click();
    await expect(melding(page)).toContainText("Betaal nog niets.");
    await page.unroute("**/api/checkout");
    const stuur = (deel: object, kop: Record<string, string> = {}) => page.request.post("/api/checkout", { data: { ...gevangen, checkoutId: crypto.randomUUID(), ...deel }, headers: { origin: new URL(page.url()).origin, ...kop } });
    for (const deel of [{ website: "http://spam" }, { elapsedMs: 500 }, { startToken: "vervalst" }, { startToken: `${Date.now()}.vervalst` }]) {
      const r = await stuur(deel);
      expect.soft(r.status(), JSON.stringify(deel)).toBe(400);
    }
    expect.soft((await stuur({}, { origin: "https://kwaad.voorbeeld.test" })).status()).toBe(403);
    expect((await staat()).bestellingen).toHaveLength(0);
  });

  test("punten: ingelogd staan de gegevens er al en gaat de korting mee", async ({ page }) => {
    await inloggen(page, "8000011");
    await expect(page.getByText("247 punten").first()).toBeVisible();
    await naarAfrekenen(page, [{ ...KUSSEN, qty: 2 }]);
    await expect(page.getByLabel("Voornaam")).toHaveValue("Anna");
    await expect(page.getByLabel("E-mailadres")).toHaveValue("anna@voorbeeld.test");
    await page.getByRole("button", { name: "Punten gebruiken" }).click();
    const tekst = await bestelknop(page).innerText();
    await bestelknop(page).click();
    await page.waitForURL(/\/bestelling\//);
    const [o] = (await staat()).bestellingen;
    expect(o.customerId).toBe(11);
    expect(o.used).toBeGreaterThan(0);
    expect(tekst).toContain(`SRD ${Math.round((o.total / 100) * 39).toLocaleString("nl-NL")}`);
  });
});

test.describe("betaalscherm", () => {
  test("foute sleutel, onbekend nummer en 30 dagen voorbij: overal hetzelfde scherm, zonder gegevens", async ({ page }) => {
    const o = await maak();
    const weg = await maak({ weg: true });
    for (const pad of [`/bestelling/${o.id}?key=wc_order_fout`, `/bestelling/999999?key=${o.key}`, klantLink(weg), `/bestelling/${o.id}`]) {
      await page.goto(pad);
      await expect(h1(page), pad).toHaveText("We kunnen deze bestelling niet tonen.");
      expect(await page.content(), pad).not.toMatch(/Geheime|1170\d{4}/);
      await expect(page.getByText(/De link klopt niet of is verlopen. Bel 468 000/)).toBeVisible();
    }
  });

  // Dertig, geen tien: mobiele klanten delen vaak een internetadres (PER_IP in src/lib/server/linkrem.ts, verruimd bij Core 0.12.0).
  test("na dertig foute links is het adres dicht en na tien nog niet, maar wie meteen de goede link opent komt erin", async ({ page, browser }) => {
    test.setTimeout(90_000);
    const o = await maak();
    const fout = async (van: number, tot: number) => {
      for (let i = van; i < tot; i++) await page.goto(`/bestelling/${o.id}?key=wc_order_fout${i}`);
      await page.goto(klantLink(o));
    };
    await fout(0, 10);
    await expect(h1(page)).toHaveText(OPEN);
    await fout(10, 30);
    await expect(h1(page)).toHaveText("We kunnen deze bestelling niet tonen.");
    const ander = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
    await eigenAdres(ander);
    await ander.goto(klantLink(o));
    await expect(h1(ander)).toHaveText(OPEN);
    await ander.context().close();
  });

  test("bewijs: geweigerd door de winkel, daarna goed, vervangen en verwijderen", async ({ page }) => {
    const o = await maak();
    await page.goto(klantLink(o));
    await zet({ uploadFout: { status: 415, code: "ssc_proof_type", message: "Dit bestand kunnen we niet lezen." } });
    await kies(page, PDF);
    await expect(page.getByText("Dit bestand kunnen we niet lezen. Stuur een schermafbeelding of pdf.")).toBeVisible();
    await zet({ uploadFout: { status: 503, code: "ssc_busy", message: "Bezig." } });
    await kies(page, PDF);
    await expect(page.getByText("Uploaden is niet gelukt. Probeer het opnieuw of stuur het via WhatsApp.")).toBeVisible();
    await zet({ uploadFout: null });
    // Opnieuw proberen stuurt hetzelfde bestand nog een keer.
    await page.getByRole("button", { name: "Opnieuw proberen" }).click();
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
    await kies(page, { name: "bon.jpg", mimeType: "image/jpeg", buffer: await foto(page, "image/jpeg", 400, 400) });
    await expect(page.getByText("bon.jpg")).toBeVisible();
    await kies(page, PDF);
    await expect(page.getByText("bon.pdf")).toBeVisible();
    expect((await staat()).bestellingen[0].proofs).toHaveLength(1);
    await page.getByRole("button", { name: "Verwijderen" }).click();
    await expect(h1(page)).toHaveText(OPEN);
    expect((await staat()).bestellingen[0].proofs).toHaveLength(0);
  });

  test("afgekeurd bewijs: de reden staat er en de klant kan een nieuw bewijs sturen", async ({ page }) => {
    const o = await maak({ proofs: [{ id: 5, at: new Date().toISOString(), status: "rejected", reason: "amount", van: "klant", token: "t", pdf: true, hash: "h" }] });
    await page.goto(klantLink(o));
    await expect(page.getByText("Het bedrag op je betaalbewijs klopt niet. Controleer je betaling en stuur een nieuw bewijs.")).toBeVisible();
    await kies(page, PDF);
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
  });

  test("vervallen: geen rekening, terughalen, betalen en bewijs sturen", async ({ page }) => {
    const o = await maak({ status: "cancelled", restore: { can: true, until: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10) } });
    await page.goto(klantLink(o));
    await expect(h1(page)).toHaveText("Je bestelling is vervallen.");
    expect(await page.content()).not.toMatch(/1170\d{4}/);
    await page.getByRole("button", { name: "Bestelling terughalen" }).click();
    await expect(page.getByText("Je bestelling is terug.")).toBeVisible();
    await expect(h1(page)).toHaveText(OPEN);
    await page.getByRole("radio", { name: /SRD/ }).check({ force: true });
    await expect(page.getByText("11709898")).toBeVisible();
    await kies(page, PDF);
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
    expect((await staat()).bestellingen[0].status).toBe("on-hold");
  });

  test("vervallen en te laat: geen terughalen, wel een bewijs voor wie al betaald had", async ({ page }) => {
    const o = await maak({ status: "cancelled", restore: { can: false, until: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10) } });
    await page.goto(klantLink(o));
    await expect(h1(page)).toHaveText("Je bestelling is vervallen.");
    await expect(page.getByRole("button", { name: "Bestelling terughalen" })).toHaveCount(0);
    await expect(page.getByText(/Maak niets meer over/)).toBeVisible();
  });

  test("de winkel ligt plat: storing met een knop om opnieuw te proberen", async ({ page }) => {
    const o = await maak();
    await zet({ corePlat: true });
    await page.goto(klantLink(o));
    await expect(page.getByText(/Dit ligt aan ons/)).toBeVisible({ timeout: 20_000 });
    await zet({ corePlat: false });
    await page.getByRole("button", { name: "Opnieuw proberen" }).click();
    await expect(h1(page)).toHaveText(OPEN, { timeout: 15_000 });
  });
});

test.describe("iemand anders betaalt", () => {
  test("nooit naam, adres, nummer, mail of producten, ook niet in de HTML of de gegevens eronder", async ({ page }) => {
    for (const deel of [{}, { status: "processing" }, { status: "cancelled" }, { soldOut: ["Jersey hoeslaken Wit"] }] as Partial<Bestelling>[]) {
      const o = await maak(deel);
      const ontvangen: string[] = [];
      const luister = async (r: import("@playwright/test").Response) => {
        // Alleen wat bij deze bestelling hoort, niet de letters en scripts van de site.
        if (/^\/(betalen|api)\b/.test(new URL(r.url()).pathname)) ontvangen.push(`${r.url()}\n${await r.text().catch(() => "")}`);
      };
      page.on("response", luister);
      await page.goto(betaalLink(o));
      await expect(h1(page)).toContainText(`#${o.id}`);
      await page.waitForTimeout(400);
      page.off("response", luister);
      expect(ontvangen.length).toBeGreaterThan(0);
      const raak = [...ontvangen, await page.content()].flatMap((t) => (new RegExp(`.{0,80}(${GEHEIM.source}).{0,40}`).exec(t) ? [`${t.slice(0, 80).split("\n")[0]}: ${new RegExp(`.{0,80}(${GEHEIM.source}).{0,40}`).exec(t)![0]}`] : []));
      expect.soft(raak, JSON.stringify(deel)).toEqual([]);
      if (Object.keys(deel).length) expect.soft(await page.content(), JSON.stringify(deel)).not.toMatch(/1170\d{4}/);
    }
  });

  test("open: rekening per munt en een bewijs sturen; de klant ziet dat daarna ook", async ({ page }) => {
    const o = await maak();
    await page.goto(betaalLink(o));
    await expect(h1(page)).toHaveText(`Betaal voor bestelling #${o.id}`);
    await expect(page.getByText("11709898")).toBeVisible();
    await page.getByRole("radio", { name: /EUR/ }).check({ force: true });
    await expect(page.getByText("11709936")).toBeVisible();
    await expect(page.getByText("Zet altijd het bestelnummer in de omschrijving.")).toBeVisible();
    await kies(page, PDF);
    await expect(page.getByText("Ontvangen. We controleren je betaling.")).toBeVisible();
    await page.goto(klantLink(o));
    await expect(h1(page)).toHaveText("Je betaalbewijs is binnen.");
  });

  test("al betaald, vervallen en een foute code", async ({ page }) => {
    const betaald = await maak({ status: "completed" });
    await page.goto(betaalLink(betaald));
    await expect(page.getByText("Deze bestelling is al betaald. Maak niets meer over.")).toBeVisible();
    const weg = await maak({ status: "cancelled" });
    await page.goto(betaalLink(weg));
    await expect(page.getByText("Deze bestelling is vervallen. Maak niets meer over.")).toBeVisible();
    await page.goto(`/betalen/${weg.id}?code=${"0".repeat(24)}`);
    await expect(h1(page)).toHaveText("We kunnen deze bestelling niet tonen.");
  });
});

test("meten gebeurt alleen in de winkel: nooit op het betaalscherm, de betalerpagina of in het account", async ({ page }) => {
  const beweeg = () => page.mouse.move(200, 200 + Math.random() * 50); // de scripts wachten op een teken van de bezoeker
  await page.goto("/contact");
  await expect.poll(async () => (await beweeg(), naarBuiten.some((u) => /facebook|googletagmanager|hotjar/.test(u))), { timeout: 8000 }).toBe(true);
  const o = await maak();
  for (const pad of [klantLink(o), betaalLink(o), "/account", "/account/bestellingen"]) {
    naarBuiten = [];
    await page.goto(pad);
    for (let i = 0; i < 5; i++) {
      await beweeg();
      await page.waitForTimeout(700);
    }
    expect.soft(naarBuiten, pad).toEqual([]);
  }
});

test.describe("inloggen", () => {
  test("vijf keer fout: de goede code werkt niet meer, een nieuwe code wel", async ({ page }) => {
    await page.goto("/account");
    await page.getByLabel("WhatsApp nummer", { exact: true }).fill("8000011");
    await page.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
    const code = page.getByLabel("Code", { exact: true });
    const knop = page.getByRole("button", { name: "Inloggen", exact: true });
    for (let i = 0; i < 5; i++) {
      await code.fill("000000");
      await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), knop.click()]);
      await expect(page.getByRole("alert").filter({ hasText: /code/i }).first()).toBeVisible();
    }
    // Het scherm biedt nu zelf alleen nog een nieuwe code aan.
    await expect(page.getByText(/Vraag een nieuwe code aan|te vaak|te veel/i).first()).toBeVisible();
    await page.getByRole("button", { name: "Stuur nieuwe code" }).click();
    await code.fill("123456");
    await knop.click();
    await expect(h1(page)).toHaveText("Mijn account");
  });

  test("nieuw nummer: naam aanvullen; dubbel nummer: bewijs met een bestelnummer", async ({ page }) => {
    await inloggen(page, "8000033");
    await page.getByLabel("Voornaam").fill("Carla");
    await page.getByLabel("Achternaam").fill("Carlaklant");
    await page.getByRole("button", { name: "Klaar" }).first().click();
    await expect(h1(page)).toHaveText("Mijn account");
    await page.context().clearCookies();
    await page.evaluate(() => localStorage.clear());
    await inloggen(page, "8000077");
    await page.getByRole("button", { name: "Vul een oud bestelnummer in" }).click();
    await page.getByLabel(/bestelnummer/i).fill("1234");
    await page.getByRole("button", { name: "Controleer" }).first().click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await page.getByLabel(/bestelnummer/i).fill("9000");
    await page.getByRole("button", { name: "Controleer" }).first().click();
    await expect(h1(page)).toHaveText("Mijn account");
  });

  test("bestellingen: nu betalen gaat naar het goede betaalscherm, factuur en eigen bewijs zijn te openen, die van een ander niet", async ({ page }) => {
    const van = await maak({ customerId: 11 });
    const betaald = await maak({ customerId: 11, status: "completed" });
    const ander = await maak({ customerId: 22, status: "completed" });
    await inloggen(page, "8000011");
    await expect(h1(page)).toHaveText("Mijn account");
    await page.goto("/account/bestellingen");
    await page.getByRole("link", { name: "Nu betalen" }).or(page.getByRole("button", { name: "Nu betalen" })).first().click();
    await expect(h1(page)).toHaveText(OPEN);
    await expect(page.getByText(`Bestelnummer #${van.id}`)).toBeVisible();
    await page.goto("/account/bestellingen");
    const factuur = await page.getByRole("link", { name: /Factuur downloaden/ }).first().getAttribute("href");
    const goed = await page.request.get(factuur!);
    expect(goed.status()).toBe(200);
    expect((await goed.body()).toString()).toContain(`Factuur ${betaald.id}`);
    const vreemd = await page.request.get(factuur!.replace(String(betaald.id), String(ander.id)));
    expect(vreemd.status()).toBeGreaterThanOrEqual(400);
    expect((await vreemd.body()).toString()).not.toContain("%PDF");
  });
});

test.describe("seintje", () => {
  test("fout nummer, daarna verstuurd met product en toestemming", async ({ page }) => {
    await page.goto("/product/hoteldekbed-percale-katoen");
    const nummer = page.getByLabel("WhatsApp nummer", { exact: true }).filter({ visible: true }).first();
    const knop = page.getByRole("button", { name: "Geef me een seintje" }).filter({ visible: true }).first();
    await nummer.fill("12");
    await knop.click();
    await expect(page.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
    expect((await staat()).seintjes).toHaveLength(0);
    await nummer.fill("8000044");
    await knop.click();
    await expect.poll(async () => (await staat()).seintjes.length).toBe(1);
    expect((await staat()).seintjes[0]).toMatchObject({ consent: true });
  });
});

test.describe("de hero van de homepage volgt de voorraad", () => {
  /** Zoals WooCommerce na een wijziging aan een product. */
  const signaal = async (page: Page) => {
    const data = JSON.stringify({ id: 19021 });
    const handtekening = createHmac("sha256", process.env.WOOCOMMERCE_WEBHOOK_SECRET!).update(data).digest("base64");
    expect((await page.request.post("/api/woocommerce/webhook", { data, headers: { "content-type": "application/json", "x-wc-webhook-topic": "product.updated", "x-wc-webhook-signature": handtekening } })).status()).toBe(200);
  };
  const wordt = (page: Page, titel: string) =>
    expect(async () => {
      await page.goto("/");
      await expect(h1(page)).toHaveText(titel, { timeout: 1000 });
    }).toPass({ timeout: 25_000 });
  const KUSSENS = [19122, 19123, 23199];

  test("op voorraad, uitverkocht, en een winkel die niet antwoordt", async ({ page }) => {
    test.setTimeout(90_000);
    await wordt(page, "Memory Foam Pillow");
    await zet({ artikel: Object.fromEntries(KUSSENS.map((id) => [id, { stock_status: "instock" }])) });
    await signaal(page);
    await wordt(page, "Onze favoriet is terug");
    await expect(page.getByText("Het Memory Foam kussen ligt weer klaar.").filter({ visible: true })).toHaveCount(1);
    await zet({ artikel: Object.fromEntries(KUSSENS.map((id) => [id, { stock_status: "outofstock" }])) });
    await signaal(page);
    await wordt(page, "Memory Foam Pillow");
    await zet({ artikel: Object.fromEntries(KUSSENS.map((id) => [id, { stock_status: "instock" }])) });
    await signaal(page);
    await wordt(page, "Onze favoriet is terug");
    await zet({ plat: true });
    await signaal(page);
    await wordt(page, "Memory Foam Pillow");
    await post("/nul");
    await signaal(page);
  });
});
