// Alle beweging op de site (docs/beweging.md): hoe vensters in en uit gaan, dat er niets verspringt, dat elke rij te slepen
// is, en dat alles stilstaat bij "minder beweging".
import { readdirSync, readFileSync } from "node:fs";
import { expect, test, type CDPSession, type Locator, type Page } from "@playwright/test";

// Met echte schuifbalken, zoals op Windows: juist daar springt een pagina opzij als een venster opent.
test.use({ launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"] } });

const TELEFOON = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const PRODUCT = "/product/cryotex-cooling-pillow";

/** Houdt bij wat verspringt. Ook wat vlak na een tik gebeurt telt mee: een venster mag de pagina nooit verplaatsen. */
const meetVerspringen = (page: Page) =>
  page.addInitScript(() => {
    const w = window as unknown as { sprong: string[] };
    w.sprong = [];
    new PerformanceObserver((lijst) => {
      for (const e of lijst.getEntries() as (PerformanceEntry & { value: number; sources: { node: Element | null }[] })[]) {
        w.sprong.push(`${e.value.toFixed(4)} ${e.sources.map((s) => `${s.node?.nodeName}.${s.node?.getAttribute?.("class")?.slice(0, 50)}`).join(", ")}`);
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
/** Een rij loopt op desktop tot de rand van het scherm. Is er even geen schuifbalk, dan ligt alleen die lege buitenrand een paar
 *  pixels anders (de kaarten staan stil); dat is niet te zien en telt hier niet. */
const sprongen = (page: Page) => page.evaluate(() => (window as unknown as { sprong: string[] }).sprong.splice(0).filter((s) => !/^[\d.]+ UL\.rij [^,]*(, UL\.rij [^,]*)*$/.test(s)));

/** Volgt een element vanaf nu, beeldje voor beeldje: verplaatsing, dekking en of het er staat. */
type Beeldje = { x: number; y: number; schaal: number; dekking: number; laag: number; er: boolean };
const volg = (el: Locator, ms: number) =>
  el.evaluate(
    (node, duur) =>
      new Promise<Beeldje[]>((klaar) => {
        const uit: Beeldje[] = [];
        const begin = performance.now();
        const kijk = () => {
          const s = getComputedStyle(node);
          const m = new DOMMatrixReadOnly(s.transform);
          const [tx = "0", ty = "0"] = s.translate === "none" ? [] : s.translate.split(" ");
          const deel = (v: string, heel: number) => (v.endsWith("%") ? (parseFloat(v) / 100) * heel : parseFloat(v));
          uit.push({
            x: m.m41 + deel(tx, (node as HTMLElement).offsetWidth),
            y: m.m42 + deel(ty, (node as HTMLElement).offsetHeight),
            schaal: m.a,
            dekking: +s.opacity,
            laag: +getComputedStyle(node, "::backdrop").opacity,
            er: s.display !== "none" && s.visibility !== "hidden",
          });
          if (performance.now() - begin < duur) requestAnimationFrame(kijk);
          else klaar(uit);
        };
        kijk();
      }),
    ms,
  );
const tussen = (beelden: Beeldje[], wat: (b: Beeldje) => number, laag: number, hoog: number) => beelden.filter((b) => b.er && wat(b) > laag && wat(b) < hoog).length;

const stilGemaakt = (page: Page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

test("tijden en curves staan alleen in globals.css, en minder beweging op een plek", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css.match(/@media[^{]*prefers-reduced-motion/g)).toHaveLength(1);
  const begin = css.indexOf("@theme");
  const thema = css.slice(begin, css.indexOf("\n}", begin));
  // Het varken is letterlijk overgenomen uit het voorbeeld dat Justin goedkeurde.
  const rest = css.replace(thema, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\.pig[\s\S]*?\n}/g, "").replace(/@keyframes (munt2|plof2)[\s\S]*?\n}/g, "");
  expect(rest.match(/\b\d*\.?\d+m?s\b(?!\w)/g)?.filter((t) => t !== "0ms") ?? []).toEqual([]);
  expect(rest).not.toMatch(/cubic-bezier|transition:\s*all|will-change/);

  const los = /duration-\d|duration-\[|ease-\[|delay-\d|transition-all|motion-(safe|reduce)|prefers-reduced-motion|cubic-bezier|will-change|behavior:\s*"smooth"|animate-\[|active:scale/;
  const bestanden = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((b) => /\.tsx?$/.test(b));
  expect(bestanden.filter((b) => los.test(readFileSync(`src/${b}`, "utf8")))).toEqual([]);
});

test.describe("desktop", () => {
  test("winkelmand groeit licht in het midden, gaat sneller weg en de pagina eronder blijft staan", async ({ page }) => {
    await meetVerspringen(page);
    await page.goto("/", { waitUntil: "networkidle" });
    const knop = page.getByRole("button", { name: /^Winkelmand openen/ }).filter({ visible: true });
    await knop.click();
    const mand = page.getByRole("dialog", { name: "Je winkelmand" });
    await expect(mand).toBeVisible();
    await stilGemaakt(page);
    await page.keyboard.press("Escape");
    await expect(mand).toBeHidden();
    await expect(knop).toBeFocused();
    await sprongen(page);

    const dialoog = page.locator("dialog.mand");
    const open = volg(dialoog, 400);
    await knop.click();
    const heen = await open;
    expect(tussen(heen, (b) => b.dekking, 0.02, 0.98)).toBeGreaterThan(2);
    expect(Math.min(...heen.filter((b) => b.er).map((b) => b.schaal))).toBeGreaterThanOrEqual(0.96);
    expect(heen.at(-1)).toMatchObject({ schaal: 1, dekking: 1, laag: 1, er: true });
    const weg = volg(dialoog, 350);
    await page.keyboard.press("Escape");
    const terug = await weg;
    expect(tussen(terug, (b) => b.dekking, 0.02, 0.98)).toBeGreaterThan(2);
    expect(terug.at(-1)!.er).toBe(false);
    expect(await sprongen(page)).toEqual([]);
  });

  test("halverwege omkeren: een venster dat nog opengaat sluit vanaf waar het staat, en daarna is de pagina meteen te gebruiken", async ({ page }) => {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    const knop = page.getByRole("button", { name: /Ocean Teal: kies je maat/ });
    await knop.click();
    const paneel = page.locator("dialog[aria-label^='Kies je maat'][open]");
    await expect(paneel).toBeVisible();
    await stilGemaakt(page);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Kies je maat/ })).toBeHidden();

    const dialoog = page.locator("dialog[aria-label^='Kies je maat']").first();
    const beelden = volg(dialoog, 700);
    await knop.click();
    await page.waitForTimeout(60);
    await page.keyboard.press("Escape");
    // De donkere laag is nog te zien, maar houdt niets meer tegen.
    expect(await page.evaluate(() => document.elementFromPoint(300, 300)?.closest("dialog"))).toBeNull();
    const x = (await beelden).filter((b) => b.er).map((b) => b.x);
    const diepst = x.indexOf(Math.min(...x));
    expect(x[diepst]).toBeLessThan(419);
    // Nergens een sprong: geen twee beeldjes achter elkaar van bijna dicht naar helemaal open of andersom.
    for (let i = 1; i < x.length; i++) expect(Math.abs(x[i] - x[i - 1])).toBeLessThan(260);
  });

  test("kies je maat maakt plaats voor Toegevoegd, zonder leeg moment", async ({ page }) => {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Ocean Teal: kies je maat/ }).click();
    const keuze = page.getByRole("dialog", { name: /Kies je maat/ });
    await expect(keuze).toBeVisible();
    await stilGemaakt(page);
    const beelden = page.evaluate(
      () =>
        new Promise<[number, number][]>((klaar) => {
          const uit: [number, number][] = [];
          const begin = performance.now();
          const kijk = () => {
            // Per paneel: hoeveel procent van de breedte er echt te zien is.
            const deel = (naam: string) => {
              const el = document.querySelector<HTMLElement>(`dialog[aria-label^="${naam}"]`);
              if (!el || getComputedStyle(el).display === "none") return 0;
              return (1 - new DOMMatrixReadOnly(getComputedStyle(el).transform).m41 / el.offsetWidth) * +getComputedStyle(el).opacity;
            };
            uit.push([deel("Kies je maat"), deel("Toegevoegd")]);
            if (performance.now() - begin < 900) requestAnimationFrame(kijk);
            else klaar(uit);
          };
          kijk();
        }),
    );
    await keuze.getByRole("button", { name: /180 × 200, King/ }).click();
    const reeks = await beelden;
    expect(reeks.at(-1)).toEqual([0, 1]);
    expect(Math.min(...reeks.map(([oud, nieuw]) => Math.max(oud, nieuw)))).toBeGreaterThan(0.15);
  });

  test("megamenu: vaagt in bij aanwijzen, wisselt meteen, en het toetsenbord wacht nergens op", async ({ page }) => {
    await meetVerspringen(page);
    await page.goto("/", { waitUntil: "networkidle" });
    await sprongen(page);
    const knoppen = page.locator("nav[aria-label=Menu] button[aria-controls]");
    const paneel = (i: number) => page.locator("nav[aria-label=Menu] li > .mega").nth(i);
    const laag = page.locator("nav[aria-label=Menu] > .mega");

    const open = volg(laag, 500);
    await knoppen.nth(0).hover();
    expect(tussen(await open, (b) => b.dekking, 0.02, 0.98)).toBeGreaterThan(1);
    await expect(paneel(0)).toBeVisible();

    const wissel = volg(laag, 300);
    await knoppen.nth(1).hover();
    await expect(paneel(1)).toBeVisible();
    await expect(paneel(0)).toBeHidden();
    expect((await wissel).every((b) => b.er && b.dekking === 1)).toBe(true);

    const weg = volg(laag, 600);
    await page.mouse.move(700, 880);
    const uit = await weg;
    expect(tussen(uit, (b) => b.dekking, 0.02, 0.98)).toBeGreaterThan(1);
    expect(uit.at(-1)!.er).toBe(false);

    await knoppen.nth(0).focus();
    const toets = volg(paneel(0), 250);
    await page.keyboard.press("Enter");
    expect(tussen(await toets, (b) => b.dekking, 0, 1)).toBe(0);
    await page.keyboard.press("Escape");
    await expect(paneel(0)).toBeHidden();
    await expect(knoppen.nth(0)).toBeFocused();
    // De muis ligt nog stil op de pagina: het menu dat met een toets openging blijft open.
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    await expect(paneel(0)).toBeVisible();
    expect(await sprongen(page)).toEqual([]);
  });
});

test.describe("slepen, pijlen en toetsenbord", () => {
  const plek = (rij: Locator) => rij.evaluate((el) => Math.round(el.scrollLeft));
  const opKaart = (rij: Locator) =>
    rij.evaluate((el) => {
      const rest = parseFloat(getComputedStyle(el).paddingLeft);
      return el.scrollLeft >= el.scrollWidth - el.clientWidth - 2 || Array.from(el.children).some((k) => Math.abs((k as HTMLElement).offsetLeft - rest - el.scrollLeft) < 3);
    });
  async function sleep(page: Page, rij: Locator, dx: number, stil = 0) {
    await rij.scrollIntoViewIfNeeded();
    const vak = (await rij.boundingBox())!;
    const [x, y] = [vak.x + vak.width * 0.7, vak.y + vak.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x + (dx * i) / 8, y);
    const onderweg = await plek(rij);
    if (stil) await page.waitForTimeout(stil);
    await page.mouse.up();
    return onderweg;
  }

  for (const [waar, adres, namen] of [
    ["de homepage", "/", null],
    ["het afrekenen", "/ontwikkel/afrekenen", null],
  ] as const) {
    test(`elke slider op ${waar}`, async ({ page }) => {
      test.slow();
      await page.goto(adres, { waitUntil: "networkidle" });
      expect(namen).toBeNull();
      const rijen = page.locator(".rij");
      const aantal = await rijen.count();
      expect(aantal).toBeGreaterThan(0);
      let bewogen = 0;
      for (let i = 0; i < aantal; i++) {
        const rij = rijen.nth(i);
        await rij.scrollIntoViewIfNeeded();
        await expect(rij).toHaveAttribute("data-klaar", "true");
        if (await rij.evaluate((el) => el.scrollWidth - el.clientWidth < 5)) continue; // past precies: geen pijl, geen effect
        bewogen++;
        const adresVoor = page.url();

        // Slepen: volgt de muis een op een, landt daarna op een hele kaart, en is geen klik op de kaart.
        const onderweg = await sleep(page, rij, -240, 80);
        expect(onderweg).toBeGreaterThan(200);
        await expect(async () => expect(await opKaart(rij)).toBe(true)).toPass();
        expect(page.url()).toBe(adresVoor);
        expect(await plek(rij)).toBeGreaterThan(0);

        // Toetsenbord: zonder beweging, dus het volgende beeldje al klaar.
        await rij.focus();
        await page.keyboard.press("Home");
        expect(await plek(rij)).toBe(0);
        await page.keyboard.press("ArrowRight");
        expect(await plek(rij)).toBeGreaterThan(50);
        expect(await opKaart(rij)).toBe(true);
        await page.keyboard.press("ArrowLeft");
        expect(await plek(rij)).toBe(0);
        await page.keyboard.press("End");
        expect(await rij.evaluate((el) => el.scrollWidth - el.clientWidth - el.scrollLeft)).toBeLessThan(2);
        await page.keyboard.press("Home");

        // Pijlen: met beweging, en twee keer snel achter elkaar gaat twee kaarten verder of tot het eind.
        const om = page.locator(".rij-om").filter({ has: page.locator(".rij") }).nth(i);
        const volgende = om.getByRole("button", { name: /: volgende$/ });
        if (await volgende.isVisible()) {
          await rij.hover();
          const loop = rij.evaluate((el) => new Promise<number>((k) => { const uniek = new Set<number>(); const t = performance.now(); const f = () => { uniek.add(Math.round(el.scrollLeft)); if (performance.now() - t < 600) requestAnimationFrame(f); else k(uniek.size); }; f(); }));
          await volgende.click();
          expect(await loop).toBeGreaterThan(4);
          expect(await opKaart(rij)).toBe(true);
          expect(await plek(rij)).toBeGreaterThan(50);
        }
      }
      expect(bewogen).toBeGreaterThan(0);
    });
  }

  test("een korte veeg met de muis loopt door, stilhouden niet, en vastpakken tijdens het schuiven zet hem stil", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const rij = page.locator(".rij").filter({ visible: true }).first();
    await rij.scrollIntoViewIfNeeded();
    await expect(rij).toHaveAttribute("data-klaar", "true");
    const kaart = await rij.evaluate((el) => (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft);
    // Een kwart kaart ver en dan stilhouden: terug naar het begin.
    await sleep(page, rij, -kaart / 4, 120);
    await expect(async () => expect(await plek(rij)).toBe(0)).toPass();
    // Even ver maar snel: naar de volgende kaart, als die er is.
    await sleep(page, rij, -kaart / 4);
    await expect(async () => expect(await plek(rij)).toBeGreaterThan(0)).toPass();
    await expect(async () => expect(await opKaart(rij)).toBe(true)).toPass();
  });

  test("galerij op volledig scherm: knoppen, toetsen en slepen", async ({ page }) => {
    await page.goto(PRODUCT, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Vergroot foto 1/ }).click();
    const groep = page.getByRole("group", { name: "Foto's op volledig scherm" });
    await expect(groep).toBeVisible();
    const breed = await groep.evaluate((el) => el.clientWidth);
    await page.getByRole("button", { name: "Volgende foto" }).click();
    await expect(async () => expect(await plek(groep)).toBe(breed)).toPass();
    await groep.focus();
    await page.keyboard.press("ArrowLeft");
    expect(await plek(groep)).toBe(0);
    await sleep(page, groep, -900, 80);
    await expect(async () => expect(await plek(groep)).toBe(breed)).toPass();
    // Dicht vaagt hij weg in plaats van te verdwijnen, en daarna opent hij weer op de gekozen foto.
    const weg = volg(page.locator("dialog:has([aria-label='Foto\\'s op volledig scherm'])"), 300);
    await page.keyboard.press("Escape");
    expect(tussen(await weg, (b) => b.dekking, 0.02, 0.98)).toBeGreaterThan(2);
    await expect(groep).toBeHidden();
    await page.getByRole("button", { name: /^Vergroot foto 1/ }).click();
    await expect(groep).toBeVisible();
    expect(await plek(groep)).toBe(0);
  });

  test("smal venster met een muis: ook de galerij en 'Andere klanten bekijken ook' zijn te slepen", async ({ page }) => {
    await page.setViewportSize({ width: 420, height: 844 });
    await page.goto(PRODUCT, { waitUntil: "networkidle" });
    for (const rij of [page.getByRole("group", { name: "Productfoto's" }), page.getByRole("region", { name: "Andere klanten bekijken ook" }).locator("ul")]) {
      expect(await sleep(page, rij, -250, 80)).toBeGreaterThan(200);
      await expect(async () => expect(await opKaart(rij)).toBe(true)).toPass();
      await expect(page.locator("dialog[open]")).toHaveCount(0);
      await expect(page).toHaveURL(PRODUCT);
    }
  });
});

test.describe("telefoon", () => {
  test.use(TELEFOON);

  /** Een echte veeg met een vinger, met vaste tijden: [y, ms na de vorige]. */
  async function veeg(cdp: CDPSession, x: number, punten: [number, number][], onderweg?: () => Promise<void>) {
    let t = Date.now() / 1000;
    const stuur = (type: "touchStart" | "touchMove" | "touchEnd", y?: number) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === undefined ? [] : [{ x, y }], timestamp: t });
    await stuur("touchStart", punten[0][0]);
    for (const [y, ms] of punten.slice(1)) {
      t += ms / 1000;
      await stuur("touchMove", y);
    }
    await onderweg?.();
    t += 0.008;
    await stuur("touchEnd");
  }

  test("kies je maat komt van onderen en is weg te vegen; te kort, terugvegen en scrollen sluiten hem niet", async ({ page }) => {
    await meetVerspringen(page);
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    const cdp = await page.context().newCDPSession(page);
    const knop = page.getByRole("button", { name: /Ocean Teal: kies je maat/ });
    await knop.scrollIntoViewIfNeeded();
    await sprongen(page);
    await knop.tap();
    const blad = page.getByRole("dialog", { name: /Kies je maat/ });
    await expect(blad).toBeVisible();
    await stilGemaakt(page);
    const vak = (await blad.boundingBox())!;
    expect(Math.round(vak.y + vak.height)).toBe(844);
    const top = vak.y + 40;
    const plek = () => blad.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    const open = () => expect(async () => expect([await plek(), await blad.evaluate((el: HTMLDialogElement) => el.open)]).toEqual([0, true])).toPass();

    // Te kort en langzaam: volgt de vinger, de laag wordt evenredig lichter, en hij veert terug.
    await veeg(cdp, 150, [[top, 0], [top + 10, 40], [top + 20, 40], [top + 40, 200], [top + 85, 300]], async () => {
      await expect.poll(plek).toBeGreaterThan(55);
      const nu = await plek();
      expect(nu).toBeLessThanOrEqual(80);
      const laag = await blad.evaluate((el) => +getComputedStyle(el, "::backdrop").opacity);
      expect(Math.abs(laag - (1 - nu / vak.height))).toBeLessThan(0.05);
    });
    await open();
    // Ver, maar op het laatst terug: niet sluiten.
    await veeg(cdp, 150, [[top, 0], [top + 10, 16], [top + 260, 60], [top + 240, 16], [top + 215, 16]]);
    await open();
    // Omhoog: voorbij de rand gebeurt er niets.
    await veeg(cdp, 150, [[top + 200, 0], [top + 150, 30], [top + 100, 30]]);
    await open();
    // Een korte snelle veeg sluit wel.
    await veeg(cdp, 150, [[top, 0], [top + 10, 10], [top + 40, 16], [top + 75, 16]]);
    await expect(blad).toBeHidden();
    await expect(knop).toBeFocused();
    await stilGemaakt(page);

    // En hij opent daarna gewoon weer helemaal.
    await page.waitForTimeout(450);
    await knop.tap();
    await expect(blad).toBeVisible();
    await open();
    expect(await sprongen(page)).toEqual([]);
  });

  test("winkelmand: vult het scherm, is van bovenaf weg te vegen, maar niet als hij gescrold is", async ({ page }) => {
    await page.goto("/ontwikkel/winkelmand");
    await page.evaluate(() => {
      const regel = (i: number) => ({ productId: i, variationId: 0, qty: 1, name: `Artikel ${i}`, variant: "", image: null, priceCents: 1000, href: "/product/hotel-verenkussen" });
      localStorage.setItem("ss_cart_v1", JSON.stringify([1, 2, 3, 4, 5, 6, 7, 8].map(regel)));
    });
    await page.reload({ waitUntil: "networkidle" });
    const cdp = await page.context().newCDPSession(page);
    await page.getByRole("button", { name: /Winkelmand openen, 8/ }).filter({ visible: true }).tap();
    const mand = page.getByRole("dialog", { name: "Je winkelmand" });
    await expect(mand).toBeVisible();
    await stilGemaakt(page);
    expect(await mand.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    const inhoud = mand.locator("> div");
    await inhoud.evaluate((el) => (el.scrollTop = 300));
    await veeg(cdp, 200, [[300, 0], [330, 16], [420, 16], [560, 16]]);
    await expect(mand).toBeVisible();
    await expect.poll(() => inhoud.evaluate((el) => el.scrollTop)).toBeLessThan(300);
    await inhoud.evaluate((el) => (el.scrollTop = 0));
    await page.waitForTimeout(300);
    await veeg(cdp, 200, [[300, 0], [330, 16], [420, 16], [560, 16]]);
    await expect(mand).toBeHidden();
  });

  test("USP regel: altijd hoogstens een tekst te zien, en hij wisselt vanzelf", async ({ page }) => {
    await page.goto("/");
    const beelden = await page.locator(".usp-rol").evaluate((ul) => {
      const regels = Array.from(ul.children) as HTMLElement[];
      const klokken = regels.map((li) => li.getAnimations()[0]);
      klokken.forEach((k) => k.pause());
      return Array.from({ length: 313 }, (_, i) => {
        klokken.forEach((k) => (k.currentTime = i * 50));
        return regels.map((li) => +getComputedStyle(li).opacity);
      });
    });
    expect(Math.max(...beelden.map((b) => b.filter((d) => d > 0.01).length))).toBe(1);
    for (const i of [0, 1, 2, 3]) expect(beelden.filter((b) => b[i] === 1).length).toBeGreaterThan(60); // ruim 3 van de 15,6 seconden
    // Alleen transform en opacity: dan loopt hij buiten het rekenwerk van de pagina om.
    const eigenschappen = await page.locator(".usp-rol > li").first().evaluate((li) => (li.getAnimations()[0].effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)));
    expect([...new Set(eigenschappen)].filter((e) => !["offset", "computedOffset", "easing", "composite"].includes(e)).sort()).toEqual(["opacity", "transform"]);
  });

  test("het mandje maakt na een tik het hele hupje af", async ({ page }) => {
    await page.goto("/ontwikkel/winkelmand", { waitUntil: "networkidle" });
    const knop = page.getByRole("button", { name: "Memory Foam Pillow in winkelmand" }).first();
    await knop.tap();
    await expect(knop).toHaveAttribute("data-hup", "");
    await expect(knop).not.toHaveAttribute("data-hup");
  });
});

for (const [naam, opzet] of [["390", TELEFOON], ["1440", { viewport: { width: 1440, height: 900 } }]] as const) {
  test.describe(`breedte ${naam}`, () => {
    test.use(opzet);

    test("productpagina: bestelbalk, uitklappers, punten op de foto en het spaarvarken verspringen niet", async ({ page }) => {
      await meetVerspringen(page);
      await page.goto(PRODUCT, { waitUntil: "networkidle" });
      expect(await sprongen(page)).toEqual([]);

      // Bestelbalk: schuift in, kan halverwege om, en is weg voor het toetsenbord zodra hij uit beeld is.
      await expect(page.locator(".bestelbalk")).toHaveCount(0);
      const onder = () => page.evaluate(() => scrollTo({ top: document.querySelector("#binnenin")!.getBoundingClientRect().top + scrollY - 200, behavior: "instant" }));
      await onder();
      const balk = page.locator(".bestelbalk");
      await expect(balk).toBeVisible();
      await stilGemaakt(page);
      const weg = volg(balk, 400);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      const beelden = await weg;
      expect(tussen(beelden, (b) => b.y, 2, 70)).toBeGreaterThan(1);
      expect(beelden.at(-1)!.er).toBe(false);
      await expect(page.getByRole("button", { name: "In winkelmand", exact: true })).toHaveCount(1);
      await onder();
      await expect(page.getByRole("button", { name: "In winkelmand", exact: true })).toHaveCount(2);
      await stilGemaakt(page);

      // Een uitklapper opent nooit uit zichzelf.
      await sprongen(page);
      const open = page.locator("section:has(#binnenin) details[open] summary");
      const eerst = await open.innerText();
      await page.waitForTimeout(7000);
      expect(await open.innerText()).toBe(eerst);
      expect(await sprongen(page)).toEqual([]);

      // Spaarvarken: loopt alleen zolang het paneel open is, en een tik zet hem stil.
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
      const varken = () => page.evaluate(() => document.getAnimations().filter((a) => ["munt2", "plof2"].includes((a as CSSAnimation).animationName)).map((a) => a.playState));
      const balkje = page.getByRole("button", { name: /^Verdien .* spaarpunt/ });
      await balkje.scrollIntoViewIfNeeded();
      await page.waitForTimeout(400);
      await sprongen(page);
      expect(await varken()).toEqual([]);
      await balkje.click();
      await expect(page.getByRole("dialog", { name: "Spaarpunten" })).toBeVisible();
      await expect.poll(varken).toEqual(["running", "running"]);
      await page.getByRole("dialog", { name: "Spaarpunten" }).getByRole("button", { name: "Beweging stilzetten" }).click();
      await expect.poll(varken).toEqual(["paused", "paused"]);
      await page.keyboard.press("Escape");
      await expect.poll(varken).toEqual([]);
      expect(await sprongen(page)).toEqual([]);
    });

    test("vensters op de homepage openen en sluiten zonder verspringen", async ({ page }) => {
      await meetVerspringen(page);
      await page.goto("/", { waitUntil: "networkidle" });
      expect(await sprongen(page)).toEqual([]);
      const telefoon = naam === "390";
      const openers: [Locator, string][] = [
        ...(telefoon ? ([[page.getByRole("button", { name: "Menu openen" }), "Menu"]] as [Locator, string][]) : ([[page.getByRole("link", { name: "Zoeken", exact: true }).filter({ visible: true }), "Zoeken"], [page.getByRole("link", { name: "Mijn account" }).filter({ visible: true }).first(), "Inloggen"]] as [Locator, string][])),
        [page.getByRole("button", { name: /^Winkelmand openen/ }).filter({ visible: true }), "Je winkelmand"],
        [page.getByRole("button", { name: /Desert Brown: kies je maat/ }), "Kies je maat"],
        [page.getByRole("button", { name: /^Lees de hele recensie/ }).first(), "Recensie van"],
      ];
      for (const [opener, titel] of openers) {
        await opener.scrollIntoViewIfNeeded();
        await page.waitForTimeout(350);
        await sprongen(page);
        const plek = await opener.boundingBox();
        await opener.click();
        const venster = page.getByRole("dialog", { name: new RegExp(`^${titel}`) });
        await expect(venster, titel).toBeVisible();
        await stilGemaakt(page);
        expect(await opener.boundingBox(), titel).toEqual(plek); // de pagina eronder staat stil, ook met een echte schuifbalk
        await page.keyboard.press("Escape");
        await expect(venster, titel).toBeHidden();
        await page.waitForTimeout(450);
        expect(await sprongen(page), titel).toEqual([]);
      }
    });

    test("een knop waarvan de tekst wisselt houdt zijn maat", async ({ page, context }) => {
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.goto("/ontwikkel/afrekenen", { waitUntil: "networkidle" });
      const knop = page.getByRole("button", { name: /^(Kopieer|Gekopieerd) .*rekening/ }).first();
      await knop.scrollIntoViewIfNeeded();
      const breed = () => knop.evaluate((el) => (el as HTMLElement).offsetWidth);
      const eerst = await breed();
      await knop.click();
      await expect(knop).toContainText("Gekopieerd");
      expect(await breed()).toBe(eerst);
    });

    test("minder beweging: niets verplaatst, niets blijft lopen", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      /** Alles wat nu beweegt, behalve een fade of kleur. */
      const beweegt = () =>
        page.evaluate(() =>
          document
            .getAnimations()
            .filter((a) => a.playState === "running")
            .flatMap((a) => {
              const e = a.effect as KeyframeEffect | null;
              const wat = [...new Set(e?.getKeyframes().flatMap((k) => Object.keys(k)) ?? [])].filter((k) => !["offset", "computedOffset", "easing", "composite", "opacity", "backgroundColor", "color", "borderColor", "display", "overlay", "visibility", "contentVisibility"].includes(k));
              return wat.length || e?.getComputedTiming().iterations === Infinity ? [`${(e?.target as Element | null)?.nodeName}: ${wat.join(",")}`] : [];
            }),
        );
      const controleer = async (doe: () => Promise<unknown>) => {
        const klok = page.evaluate(() => {
          const w = window as unknown as { bezig: boolean };
          w.bezig = true;
        });
        await klok;
        await doe();
        for (let i = 0; i < 5; i++) expect(await beweegt()).toEqual([]);
      };
      await page.goto("/", { waitUntil: "networkidle" });
      expect(await beweegt()).toEqual([]);
      if (naam === "390") {
        await expect(page.locator(".usp-rol > li").filter({ visible: true })).toHaveCount(1);
        await controleer(() => page.getByRole("button", { name: "Menu openen" }).click());
        await page.keyboard.press("Escape");
      } else {
        await controleer(() => page.locator("nav[aria-label=Menu] button[aria-controls]").first().hover());
        await expect(page.locator("nav[aria-label=Menu] > .mega")).toHaveCSS("opacity", "1");
        await page.mouse.move(700, 880);
        const rij = page.locator(".rij").filter({ visible: true }).first();
        await rij.hover();
        const volgende = page.getByRole("button", { name: /: volgende$/ }).filter({ visible: true }).first();
        await volgende.click();
        const plek = await rij.evaluate((el) => el.scrollLeft);
        expect(plek).toBeGreaterThan(0);
      }
      await page.goto(PRODUCT, { waitUntil: "networkidle" });
      await controleer(() => page.getByRole("button", { name: /^Verdien .* spaarpunt/ }).click());
      await page.keyboard.press("Escape");
      await controleer(() => page.evaluate(() => scrollTo({ top: document.querySelector("#binnenin")!.getBoundingClientRect().top + scrollY - 200, behavior: "instant" })));
      await expect(page.locator(".bestelbalk")).toBeVisible();
      const vraag = page.locator("section:has(#binnenin) summary").nth(1);
      await controleer(() => vraag.click());
    });
  });
}
