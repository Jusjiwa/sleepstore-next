// Wat er gebeurt als iemand halverwege van gedachten verandert, als de verbinding wegvalt of traag is, en of alles wat blijft
// bewegen stil te zetten is. Elke test speelt een gemeten scenario na uit de controle van ronde 4 (docs/beweging.md).
import { readFileSync } from "node:fs";
import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";
import { inloggen, naarAfrekenen } from "./betaalreis";

const TELEFOON = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const PRODUCT = "/product/cryotex-cooling-pillow";
const GEEN_VERBINDING = "Geen verbinding. Controleer je internet en probeer het opnieuw.";

/** Zet vooraf ophalen in een rustig moment uit, zoals bij wie zijn databundel spaart: dan is te zien wat de tik zelf doet. */
const nietVooraf = (page: Page) => page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true } }));
const mandje = (page: Page) => page.getByRole("button", { name: /^Winkelmand openen/ }).filter({ visible: true });
const melding = (page: Page) => page.getByRole("alert").filter({ hasText: GEEN_VERBINDING });
const rustig = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

/** Leest elk beeldje een waarde, ms lang. */
const volg = <T,>(el: Locator, ms: number, lees: (node: HTMLElement) => T) =>
  el.evaluate(
    (node, [duur, bron]) =>
      new Promise<T[]>((klaar) => {
        const kijk = new Function(`return ${bron}`)() as (n: Element) => T;
        const uit: T[] = [];
        const begin = performance.now();
        const stap = () => {
          uit.push(kijk(node));
          if (performance.now() - begin < duur) requestAnimationFrame(stap);
          else klaar(uit);
        };
        stap();
      }),
    [ms, lees.toString()] as const,
  );
const hoogte = (node: HTMLElement) => new DOMMatrixReadOnly(getComputedStyle(node).transform).m42;
const laag = (node: HTMLElement) => +getComputedStyle(node, "::backdrop").opacity;
/** Grootste verschil tussen twee beeldjes achter elkaar. */
const sprong = (reeks: number[], teken = 0) => Math.max(0, ...reeks.slice(1).map((v, i) => (teken ? teken * (v - reeks[i]) : Math.abs(v - reeks[i]))));

test.describe("de verbinding valt weg (bevinding 1)", () => {
  test.beforeEach(({ page }) => nietVooraf(page));

  for (const [waar, adres, knop, venster] of [
    ["het mandje", "/contact", mandje, "Je winkelmand"],
    ["Kies je maat", "/ontwikkel/winkelmand", (p: Page) => p.getByRole("button", { name: /Ocean Teal: kies je maat/ }), /Kies je maat/],
    ["zoeken", "/contact", (p: Page) => p.getByRole("link", { name: "Zoeken", exact: true }).filter({ visible: true }), "Zoeken"],
    ["inloggen", "/contact", (p: Page) => p.getByRole("link", { name: "Mijn account" }).filter({ visible: true }).first(), "Inloggen"],
  ] as const) {
    test(`${waar}: de pagina blijft staan, er komt een melding en de volgende tik werkt`, async ({ page, context }) => {
      await page.goto(adres, { waitUntil: "networkidle" });
      const kop = await page.getByRole("heading", { level: 1 }).innerText();
      await context.setOffline(true);
      for (let i = 0; i < 2; i++) {
        await knop(page).click();
        await expect(melding(page)).toBeVisible();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(kop);
        await expect(page).toHaveURL(adres);
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }
      await context.setOffline(false);
      await knop(page).click();
      await expect(page.getByRole("dialog", { name: venster })).toBeVisible();
      await expect(melding(page)).toHaveCount(0);
    });
  }

  test("op het afrekenen blijft ook staan wat de klant al had ingevuld", async ({ page, context }) => {
    await naarAfrekenen(page);
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Voornaam").fill("Ana");
    await page.getByLabel("E-mailadres").fill("ana@example.com");
    await context.setOffline(true);
    await mandje(page).click();
    await expect(melding(page)).toBeVisible();
    await expect(page.getByLabel("Voornaam")).toHaveValue("Ana");
    await expect(page.getByLabel("E-mailadres")).toHaveValue("ana@example.com");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("telefoonmenu: de melding staat in het menu, want daar is de klant", async ({ browser }) => {
    const context = await browser.newContext({ ...TELEFOON, baseURL: test.info().project.use.baseURL });
    const page = await context.newPage();
    await nietVooraf(page);
    await page.goto("/contact", { waitUntil: "networkidle" });
    await context.setOffline(true);
    await page.getByRole("button", { name: "Menu openen" }).tap();
    await page.getByRole("button", { name: "Zoek een product" }).tap();
    await expect(page.getByRole("dialog", { name: "Menu" }).getByRole("alert")).toHaveText(GEEN_VERBINDING);
    await context.close();
  });

  test("toegevoegd zonder verbinding: de klant leest dat het gelukt is, en niet dat hij het nog eens moet proberen", async ({ page, context }) => {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    await context.setOffline(true);
    await page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first().click();
    await expect(page.getByRole("alert").filter({ hasText: /^Toegevoegd$/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Winkelmand openen, 1 artikel" }).filter({ visible: true })).toBeVisible();
  });

  test("een hapering: de tweede poging haalt het bestand echt opnieuw op en het venster gaat vanzelf open", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const keren = new Map<string, number>();
    await page.route("**/_next/static/chunks/*.js*", (r) => {
      const adres = r.request().url();
      keren.set(adres, (keren.get(adres) ?? 0) + 1);
      return keren.get(adres)! <= 2 ? r.abort() : r.continue();
    });
    // Zonder muis erheen: dan is de tik de eerste die het bestand vraagt.
    await mandje(page).evaluate((el: HTMLElement) => el.click());
    await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
    expect(Math.max(...keren.values())).toBeGreaterThan(2);
  });
});

test.describe("traag laden (bevinding 15)", () => {
  /** Houdt elk bestand dat na nu gevraagd wordt tegen tot laatDoor(). */
  async function houdTegen(page: Page) {
    let laatDoor = () => {};
    const wacht = new Promise<void>((k) => (laatDoor = k));
    await page.route("**/_next/static/chunks/*.js*", async (r) => {
      await wacht;
      await r.continue().catch(() => {});
    });
    return laatDoor;
  }
  test.beforeEach(({ page }) => nietVooraf(page));

  test("een schermlezer hoort dat het even duurt", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const laatDoor = await houdTegen(page);
    await mandje(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Even geduld" })).toBeAttached();
    laatDoor();
    await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Even geduld" })).toHaveCount(0);
  });

  test("is de klant al op een andere pagina, dan gaat het venster daar niet meer open", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const link = page.locator('a[href="/veelgestelde-vragen"]').filter({ visible: true }).first();
    await link.scrollIntoViewIfNeeded();
    await link.hover();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    const laatDoor = await houdTegen(page);
    await mandje(page).evaluate((el: HTMLElement) => el.click());
    await link.click();
    await expect(page).toHaveURL("/veelgestelde-vragen");
    laatDoor();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await mandje(page).click();
    await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
  });
});

test.describe("vangnet als een pagina stukloopt (bevinding 1)", () => {
  /** Laat het onderdeel om dit element tijdens het tekenen een fout gooien, zoals een echte fout in de code. */
  const maakStuk = (page: Page, waar: string) =>
    page.locator(waar).filter({ visible: true }).first().evaluate((el) => {
      type Haak = { queue?: { dispatch?: (f: () => never) => void } | null; next?: Haak | null };
      type Vezel = { return: Vezel | null; memoizedState: Haak | null };
      const sleutel = Object.keys(el).find((k) => k.startsWith("__reactFiber$"))!;
      for (let nu: Vezel | null = (el as unknown as Record<string, Vezel>)[sleutel]; nu; nu = nu.return) {
        for (let haak = nu.memoizedState; haak && typeof haak === "object" && "queue" in haak; haak = haak.next ?? null) {
          if (!haak.queue?.dispatch) continue;
          return haak.queue.dispatch(() => {
            throw new Error("proef");
          });
        }
      }
      throw new Error("geen onderdeel met een eigen stand gevonden");
    });

  for (const [zone, adres, kop] of [
    ["winkel", PRODUCT, true],
    ["prive", "/bestelling/1?demo=open&munt=SRD", true],
    ["kaal", "/betalen/1?demo=open", false],
  ] as const) {
    test(`zone ${zone}: in het kader van de zone, in het Nederlands, en opnieuw proberen werkt`, async ({ page, context }) => {
      await page.goto(adres, { waitUntil: "networkidle" });
      const titel = await page.getByRole("heading", { level: 1 }).innerText();
      for (const zonder of [false, true]) {
        await context.setOffline(zonder);
        await maakStuk(page, "main h1, main button");
        await expect(page.getByRole("heading", { level: 1 })).toHaveText("Er ging iets mis");
        await expect(mandje(page)).toHaveCount(kop ? 1 : 0);
        expect(await page.evaluate(() => ["fbq", "gtag", "hj", "dataLayer"].filter((n) => n in window))).toEqual([]);
        await page.getByRole("button", { name: "Opnieuw proberen" }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(titel);
      }
    });
  }

  test("ook als het kader zelf stukloopt", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    await maakStuk(page, "header nav button");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Er ging iets mis");
    await expect(page.locator("html")).toHaveAttribute("lang", "nl");
    await page.getByRole("button", { name: "Opnieuw proberen" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact");
  });
});

test.describe("vensters zijn er al voor de tik (bevinding 6 en 7)", () => {
  test("computer: aanwijzen haalt de winkelmand op", async ({ page, context }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    await mandje(page).hover();
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(300);
    await context.setOffline(true);
    await mandje(page).click();
    await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
  });

  test.describe("telefoon", () => {
    test.use(TELEFOON);
    test("in een rustig moment na het laden komen de winkelmand en Kies je maat binnen", async ({ page, context }) => {
      await page.goto("/", { waitUntil: "load" });
      const laden = await page.evaluate(() => performance.timing.loadEventStart - performance.timing.navigationStart);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(600);
      // Niets extra's voordat de pagina klaar is.
      const html = await (await page.request.get("/")).text();
      const extra = await page.evaluate((h) => (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((r) => r.name.includes("/chunks/") && r.name.endsWith(".js") && !h.includes(r.name.split("/").at(-1)!)).map((r) => r.startTime), html);
      expect(extra.length).toBeGreaterThan(0);
      expect(Math.min(...extra)).toBeGreaterThanOrEqual(laden);
      await context.setOffline(true);
      await page.getByRole("button", { name: /Desert Brown: kies je maat/ }).tap();
      await expect(page.getByRole("dialog", { name: /Kies je maat/ })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: /Kies je maat/ })).toBeHidden();
      await mandje(page).tap();
      await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
    });
  });

  test("inloggen bij afrekenen staat er meteen, ook als de winkel traag antwoordt, en gaat na het inloggen gewoon dicht", async ({ page }) => {
    await naarAfrekenen(page);
    await page.waitForLoadState("networkidle");
    await page.route("**/api/account/login", async (r) => {
      if (r.request().postDataJSON().step === "methods") await new Promise((k) => setTimeout(k, 3000));
      await r.continue().catch(() => {});
    });
    await page.getByRole("button", { name: /^Log in en spaar/ }).click();
    const venster = page.locator("dialog[open]");
    await expect(venster.getByLabel("WhatsApp nummer", { exact: true })).toBeVisible({ timeout: 1000 });
    const weg = page.evaluate(
      () =>
        new Promise<number>((klaar) => {
          let tussen = 0;
          const kijk = () => {
            const el = document.querySelector("dialog.paneel:not([open])");
            const d = el && getComputedStyle(el).display !== "none" ? +getComputedStyle(el).opacity : null;
            if (d !== null && d > 0.02 && d < 0.98) tussen++;
            if (tussen && d === null) klaar(tussen);
            else requestAnimationFrame(kijk);
          };
          kijk();
        }),
    );
    await inloggen(venster);
    expect(await weg).toBeGreaterThan(2);
    await expect(page.getByText("Met deze bestelling spaar je")).toBeVisible();
  });
});

test.describe("telefoon", () => {
  test.use(TELEFOON);
  const stuur = (cdp: CDPSession, type: "touchStart" | "touchMove" | "touchEnd", y?: number, x = 150) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y }] });
  const wacht = (ms: number) => new Promise((k) => setTimeout(k, ms));

  async function openMaat(page: Page) {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    const knop = page.getByRole("button", { name: /Ocean Teal: kies je maat/ });
    await knop.scrollIntoViewIfNeeded();
    await knop.tap();
    const blad = page.getByRole("dialog", { name: /Kies je maat/ });
    await expect(blad).toBeVisible();
    await rustig(page);
    return { knop, blad, top: (await blad.boundingBox())!.y + 40, cdp: await page.context().newCDPSession(page) };
  }

  test("vegen: opnieuw vastpakken terwijl hij terugveert, en het blad blijft onder de vinger (bevinding 2.1)", async ({ page }) => {
    const { blad, top, cdp } = await openMaat(page);
    await stuur(cdp, "touchStart", top);
    for (const y of [10, 30, 60, 85]) await stuur(cdp, "touchMove", top + y);
    await wacht(80); // stilhouden: geen snelle veeg
    await stuur(cdp, "touchEnd");
    await stuur(cdp, "touchStart", top);
    for (const y of [10, 40, 80, 120]) await stuur(cdp, "touchMove", top + y);
    const reeks = await volg(blad, 400, hoogte);
    expect(Math.min(...reeks)).toBeGreaterThan(80);
    expect(sprong(reeks)).toBeLessThan(2);
    await stuur(cdp, "touchEnd");
  });

  test("vegen: overnemen terwijl het blad nog binnenkomt, zonder terug te springen (bevinding 2.2)", async ({ page }) => {
    const { blad, knop, cdp } = await openMaat(page);
    await page.keyboard.press("Escape");
    await expect(blad).toBeHidden();
    await page.waitForTimeout(500);
    const dialoog = page.locator("dialog[aria-label^='Kies je maat']").first();
    await knop.evaluate((el: HTMLElement) => el.click());
    await wacht(60);
    const reeks = volg(dialoog, 400, hoogte);
    await stuur(cdp, "touchStart", 800);
    await wacht(50);
    await stuur(cdp, "touchMove", 822); // de browser geeft pas iets door na 15 px
    await wacht(100);
    expect(sprong(await reeks, 1)).toBeLessThan(6); // de vinger houdt hem tegen, maar duwt hem niet terug
    await stuur(cdp, "touchEnd");
  });

  test("vegen: weggeveegd en meteen weer geopend, de donkere laag loopt gewoon mee (bevinding 2.3)", async ({ page }) => {
    const { blad, knop, top, cdp } = await openMaat(page);
    await stuur(cdp, "touchStart", top);
    for (const y of [10, 60, 140, 260]) await stuur(cdp, "touchMove", top + y);
    await stuur(cdp, "touchEnd");
    await wacht(120);
    const reeks = volg(page.locator("dialog[aria-label^='Kies je maat']").first(), 600, laag);
    await knop.evaluate((el: HTMLElement) => el.click());
    const beelden = await reeks;
    expect(beelden.at(-1)).toBe(1);
    expect(sprong(beelden)).toBeLessThan(0.35);
    await expect(blad).toBeVisible();
  });

  test("vegen: de eerste beweging omlaag is meteen van het blad, opzij en omhoog van de browser (bevinding 10)", async ({ page }) => {
    const { blad } = await openMaat(page);
    expect(await blad.evaluate((el) => getComputedStyle(el).touchAction)).toBe("manipulation");
    const tegengehouden = (dx: number, dy: number) =>
      blad.evaluate(
        (el, [x, y]) => {
          const doel = el.querySelector("p")!;
          const raak = (cx: number, cy: number) => new Touch({ identifier: 7, target: doel, clientX: cx, clientY: cy });
          const stuur = (type: string, t: Touch, op = [t]) => doel.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: op, changedTouches: [t] }));
          stuur("touchstart", raak(150, 500));
          const vrij = stuur("touchmove", raak(150 + x, 500 + y));
          stuur("touchcancel", raak(150 + x, 500 + y), []);
          return !vrij;
        },
        [dx, dy] as const,
      );
    expect(await tegengehouden(0, 2)).toBe(true);
    expect(await tegengehouden(3, 1)).toBe(false);
    expect(await tegengehouden(0, -2)).toBe(false);
  });

  test("van Toegevoegd naar de winkelmand: de donkere laag zakt niet weg (bevinding 11)", async ({ page }) => {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first().tap();
    await expect(page.getByRole("dialog", { name: "Toegevoegd" })).toBeVisible();
    await rustig(page);
    const reeks = volg(page.locator("body"), 700, () => 1 - Array.from(document.querySelectorAll("dialog")).reduce((licht, d) => licht * (getComputedStyle(d).display === "none" ? 1 : 1 - 0.5 * +getComputedStyle(d, "::backdrop").opacity), 1));
    await page.getByRole("button", { name: "Naar winkelmand" }).tap();
    const beelden = await reeks;
    await expect(page.getByRole("dialog", { name: "Je winkelmand" })).toBeVisible();
    expect(Math.min(...beelden)).toBeGreaterThan(0.42);
    expect(Math.max(...beelden)).toBeLessThan(0.56);
  });

  const usp = (page: Page) => page.locator(".usp-rol > li").evaluateAll((regels) => regels.map((li) => li.getAnimations()[0]?.playState));
  test("USP regel: een valse hover zet hem niet stil, een tik wel, en nog een tik weer aan (bevinding 5 en 16)", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const balk = page.getByRole("complementary", { name: "Voordelen" });
    await page.mouse.move(30, 79);
    await page.waitForTimeout(100);
    expect(new Set(await usp(page))).toEqual(new Set(["running"]));
    // Midden in een wissel: dan staat de volgende regel er meteen helemaal.
    await page.locator(".usp-rol").evaluate((ul) => ul.getAnimations({ subtree: true }).forEach((a) => (a.currentTime = 15600 * 0.235)));
    await balk.tap({ position: { x: 12, y: 18 } });
    expect(new Set(await usp(page))).toEqual(new Set(["paused"]));
    expect(await page.locator(".usp-rol > li").evaluateAll((r) => r.map((li) => +getComputedStyle(li).opacity))).toEqual([0, 1, 0, 0]);
    await expect(page.getByRole("button", { name: "Beweging stilzetten" })).toHaveAttribute("aria-pressed", "true");
    await balk.tap({ position: { x: 12, y: 18 } });
    await expect.poll(async () => new Set(await usp(page))).toEqual(new Set(["running"]));
  });

  test("USP regel: de link erin blijft een link", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    await page.locator(".usp-rol").evaluate((ul) => ul.getAnimations({ subtree: true }).forEach((a) => (a.currentTime = 0)));
    await page.locator(".usp-rol a").tap();
    await expect(page).toHaveURL("/recensies");
  });

  test("USP regel: het grotere tikvlak pakt niets af van de link eronder", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const terug = page.getByRole("link", { name: "Terug naar home" });
    const vlak = (await terug.boundingBox())!;
    expect(vlak.height).toBeGreaterThanOrEqual(44);
    await page.touchscreen.tap(vlak.x + 40, vlak.y + 2);
    await expect(page).toHaveURL("/");
  });

  test("zwevend product: een tik op de foto zet het stil en weer aan, en de punten werken nog (bevinding 16)", async ({ page }) => {
    await page.goto(PRODUCT, { waitUntil: "networkidle" });
    const blok = page.locator("section:has(#binnenin)");
    await blok.locator(".zweef").scrollIntoViewIfNeeded();
    const loopt = () => blok.locator(".zweef, .zweef-schaduw").evaluateAll((l) => l.map((el) => el.getAnimations()[0].playState));
    await expect.poll(loopt).toEqual(["running", "running"]);
    await blok.getByRole("button", { name: "Beweging stilzetten" }).dispatchEvent("click");
    await expect.poll(loopt).toEqual(["paused", "paused"]);
    await blok.getByRole("button", { name: /^2\. / }).tap();
    await expect(blok.locator("details").nth(1)).toHaveAttribute("open", "");
    await expect.poll(loopt).toEqual(["paused", "paused"]);
    await blok.getByRole("button", { name: "Beweging stilzetten" }).dispatchEvent("click");
    await expect.poll(loopt).toEqual(["running", "running"]);
  });

  test("minder beweging: geen merkje dat blijft hangen, niets om stil te zetten, en het rondje van een knop die bezig is draait (bevinding 9 en 14)", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    const knop = page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first();
    await knop.tap();
    await expect(page.getByRole("dialog", { name: "Toegevoegd" })).toBeVisible();
    await expect(knop).not.toHaveAttribute("data-hup");
    await expect(page.getByRole("button", { name: "Beweging stilzetten" })).toHaveCount(0);

    await naarAfrekenen(page);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Log in en spaar/ }).tap();
    const venster = page.getByRole("dialog", { name: "Inloggen" });
    await venster.getByLabel("WhatsApp nummer", { exact: true }).fill("8123456");
    await page.route("**/api/account/login", async (r) => {
      await new Promise((k) => setTimeout(k, 1500));
      await r.continue().catch(() => {});
    });
    await venster.getByRole("button", { name: "Stuur code via WhatsApp" }).tap();
    await expect.poll(() => venster.locator(".animate-draai").evaluate((el) => el.getAnimations().map((a) => a.playState)), { timeout: 1400 }).toEqual(["running"]);
  });
});

test.describe("rijen en het mandje", () => {
  /** De rij met de meeste kaarten die nog buiten beeld staan. */
  async function langsteRij(page: Page) {
    await page.goto("/", { waitUntil: "networkidle" });
    const nummer = await page.locator(".rij").evaluateAll((rijen) => rijen.map((r, i) => [r.scrollWidth - r.clientWidth, i]).sort((a, b) => b[0] - a[0])[0][1]);
    const rij = page.locator(".rij").nth(nummer);
    await rij.scrollIntoViewIfNeeded();
    await expect(rij).toHaveAttribute("data-klaar", "true");
    const knop = page.locator(".rij-om").filter({ has: page.locator(".rij") }).nth(nummer).getByRole("button", { name: /: volgende$/ });
    await rij.hover();
    await expect(knop).toBeVisible();
    return { rij, knop };
  }

  for (const tempo of [80, 150]) {
    test(`elke klik op de pijl telt, ook om de ${tempo} ms (bevinding 3)`, async ({ page }) => {
      const { rij, knop } = await langsteRij(page);
      const [kaart, ver] = await rij.evaluate((el) => [(el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft, el.scrollWidth - el.clientWidth]);
      const klikken = Math.min(3, Math.floor(ver / kaart));
      expect(klikken).toBeGreaterThan(1);
      await knop.evaluate(async (el: HTMLElement, [n, ms]) => {
        for (let i = 0; i < n; i++) {
          el.click();
          await new Promise((k) => setTimeout(k, ms));
        }
      }, [klikken, tempo] as const);
      await page.waitForTimeout(500);
      expect(Math.round((await rij.evaluate((el) => el.scrollLeft)) / kaart)).toBe(klikken);
    });
  }

  test("er blijft geen lege animatie lopen, en een kaart krijgt alleen een nieuw merkje als er iets verandert (bevinding 12 en 13)", async ({ page }) => {
    const { rij, knop } = await langsteRij(page);
    await rij.evaluate((el) => {
      const w = window as unknown as { zinloos: number };
      w.zinloos = 0;
      new MutationObserver((lijst) => lijst.forEach((m) => (w.zinloos += +(m.oldValue === (m.target as Element).getAttribute("data-buiten"))))).observe(el, { subtree: true, attributeFilter: ["data-buiten"], attributeOldValue: true });
    });
    const lopend = await knop.evaluate(async (el: HTMLElement) => {
      const r = el.closest(".rij-om")!.querySelector(".rij")!;
      el.click();
      await new Promise((k) => setTimeout(k, 60));
      el.click();
      await new Promise((k) => setTimeout(k, 60));
      const tijdens = r.getAnimations().length;
      r.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      return [tijdens, r.getAnimations().length];
    });
    expect(lopend).toEqual([1, 0]);
    expect(await page.evaluate(() => (window as unknown as { zinloos: number }).zinloos)).toBe(0);
  });

  test("het hupje van het mandje loopt af als de muis halverwege weggaat (bevinding 8)", async ({ page }) => {
    await page.goto("/contact", { waitUntil: "networkidle" });
    const teken = mandje(page).locator(".mandje-teken");
    await page.mouse.move(700, 600);
    const loopt = () => teken.evaluate((el) => el.getAnimations().filter((a) => a.playState === "running").length);
    await mandje(page).hover();
    await page.waitForTimeout(120);
    expect(await loopt()).toBe(1);
    await page.mouse.move(700, 600);
    expect(await loopt()).toBe(1);
    await expect.poll(loopt).toBe(0);
    await expect(mandje(page)).not.toHaveAttribute("data-hup");
  });
});

for (const [naam, opzet] of [["390", TELEFOON], ["1440", { viewport: { width: 1440, height: 900 } }]] as const) {
  test.describe(`breedte ${naam}`, () => {
    test.use(opzet);
    test("kijk binnenin: wisselen van uitklapper laat niets stuiteren (bevinding 4)", async ({ page }) => {
      await page.goto(PRODUCT, { waitUntil: "networkidle" });
      const blok = page.locator("section:has(#binnenin)");
      const kop = blok.locator("summary").nth(1);
      await blok.locator("summary").first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      const beelden = volg(blok, 500, (el) => [el.querySelector("details:last-of-type")!.getBoundingClientRect().bottom, el.querySelectorAll("summary")[1].getBoundingClientRect().top]);
      // Een echte tik: alleen dan komt het antwoord van React een beeldje later dan dat van de browser.
      await (naam === "390" ? kop.tap() : kop.click());
      const reeks = await beelden;
      await expect(blok.locator("details[open]")).toHaveCount(1);
      for (const i of [0, 1]) {
        const v = reeks.map((b) => b[i]);
        const [laagste, hoogste] = [Math.min(v[0], v.at(-1)!), Math.max(v[0], v.at(-1)!)];
        // Hoeveel er voorbij het begin of het eind geschoten wordt.
        expect(Math.max(laagste - Math.min(...v), Math.max(...v) - hoogste), i ? "de aangeklikte kop" : "alles eronder").toBeLessThan(3);
      }
    });
  });
}

test("docs/beweging.md noemt elke tijd, curve, wachttijd en drempel (bevinding 17)", () => {
  const doc = readFileSync("docs/beweging.md", "utf8");
  const css = readFileSync("src/app/globals.css", "utf8");
  const begin = css.indexOf("@theme");
  const namen = [...css.slice(begin, css.indexOf("\n}", begin)).matchAll(/--(?:duration|ease)-[a-z-]+(?=:)/g)].map((m) => m[0]);
  for (const bestand of ["ui/useVeegDicht.ts", "ui/useSleepRij.ts", "ui/Later.tsx", "layout/Megamenu.tsx", "betalen/Bankgegevens.tsx"]) {
    namen.push(...[...readFileSync(`src/components/${bestand}`, "utf8").matchAll(/^(?:export )?const ([A-Z_]+) = (?:-?[\d.]+|\[[\d, _]+\]);/gm)].map((m) => `\`${m[1]}\``));
  }
  expect(namen.length).toBeGreaterThan(30);
  expect(namen.filter((n) => !doc.includes(n.replace(/-uit$/, "")) && !doc.includes(n))).toEqual([]);
});
