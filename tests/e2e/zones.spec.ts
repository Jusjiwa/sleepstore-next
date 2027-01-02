// De drie zones: (winkel) mag meten, (prive) en (kaal) nooit. In de gewone demobouw laadt er nergens iets. Met METEN=1
// (npm run test:meten, een bouw buiten de demo met nepnummers) laden de scripts in de winkel wel, en is dit het echte bewijs.
import { expect, test, type Page } from "@playwright/test";
import { bedienbaar, bestelknop } from "./betaalreis";

const METEN = process.env.METEN === "1";
const MEETDIENST = /(^|\.)(facebook\.(com|net)|google-analytics\.com|googletagmanager\.com|analytics\.google\.com|doubleclick\.net|hotjar\.(com|io))$/;
const PRIVE = ["/account", "/account/registreren", "/account/bestaat-niet", "/bestelling/1?key=wc_order_geheim", "/bestelling", "/betalen/1?code=geheim", "/betalen"];

/** Houdt elk verzoek naar een meetdienst tegen en onthoudt het, met de pagina die erom vroeg. */
async function luister(page: Page) {
  const verzoeken: string[] = [];
  await page.route(
    (url) => MEETDIENST.test(url.hostname),
    (route) => {
      verzoeken.push(`${new URL(page.url()).pathname} > ${route.request().url()}`);
      return route.abort();
    },
  );
  return verzoeken;
}
const globalen = (page: Page) => page.evaluate(() => ["fbq", "_fbq", "gtag", "dataLayer", "hj", "_hjSettings"].filter((n) => n in window));
/** De scripts wachten op een teken van de bezoeker (hier de muis) en dan op een rustig moment, uiterlijk drie seconden. */
const rust = async (page: Page) => {
  // Een paar keer: wat de muis doet voordat React luistert, telt niet mee.
  for (let i = 0; i < 5; i++) {
    await page.mouse.move(700 + i, 300);
    await page.waitForTimeout(100);
  }
  await page.evaluate(() => new Promise((r) => requestIdleCallback(() => setTimeout(r, 300), { timeout: 3500 })));
};
const merk = (page: Page) => page.evaluate(() => void ((window as unknown as { merk: number }).merk = 1));
const nogMerk = (page: Page) => page.evaluate(() => "merk" in window);

async function niets(page: Page, verzoeken: string[]) {
  await rust(page);
  expect(await globalen(page), page.url()).toEqual([]);
  expect(verzoeken, page.url()).toEqual([]);
}
/** Met METEN=1: welke diensten hier draaien. Alle drie, of zonder Hotjar (die neemt het scherm op). */
async function diensten(page: Page, verzoeken: string[], hotjar: boolean) {
  await rust(page);
  await expect.poll(() => verzoeken.length, page.url()).toBe(hotjar ? 3 : 2);
  expect(await globalen(page), page.url()).toEqual(["fbq", "_fbq", "gtag", "dataLayer", ...(hotjar ? ["hj", "_hjSettings"] : [])]);
  expect(verzoeken.some((v) => v.includes("hotjar"))).toBe(hotjar);
}
/** Begint in de winkel. Met METEN=1 moeten daar de diensten draaien, anders bewijst de rest niets. */
async function beginInWinkel(page: Page, adres: string, verzoeken: string[]) {
  await page.goto(adres);
  await rust(page);
  if (METEN) await diensten(page, verzoeken, adres !== "/afrekenen");
  else {
    expect(await globalen(page)).toEqual([]);
    expect(verzoeken).toEqual([]);
  }
  await merk(page);
  verzoeken.length = 0;
}

test("geen meetscript op account, bestelling en betalen bij een direct bezoek", async ({ page }) => {
  const verzoeken = await luister(page);
  for (const adres of PRIVE) {
    await page.goto(adres);
    await niets(page, verzoeken);
  }
});

test("ook niet via een link vanuit de winkel: elke overgang laadt de pagina opnieuw", async ({ page }) => {
  const verzoeken = await luister(page);
  await beginInWinkel(page, "/contact", verzoeken);
  // Zonder deze vlag opent het poppetje de pop-up om in te loggen; met de vlag is het een gewone link.
  await page.evaluate(() => localStorage.setItem("ss_ingelogd", "1"));
  await page.locator("header").getByRole("link", { name: "Mijn account" }).click();
  await expect(page).toHaveURL("/account");
  expect(await nogMerk(page)).toBe(false);
  await niets(page, verzoeken);

  // Binnen de zone zelf blijft het gewoon snel, zonder herladen.
  await page.goto("/account/bestaat-niet");
  await merk(page);
  await page.locator("header").getByRole("link", { name: "Mijn account" }).click();
  await expect(page).toHaveURL("/account");
  expect(await nogMerk(page)).toBe(true);

  // Terug naar de winkel: weer een volle lading, en het adres van Mijn account gaat niet als vorige pagina mee.
  await page.locator("footer").getByRole("link", { name: "Veelgestelde vragen" }).locator("visible=true").click();
  await expect(page).toHaveURL("/veelgestelde-vragen");
  expect(await nogMerk(page)).toBe(false);
  expect(await page.evaluate(() => document.referrer)).not.toContain("account");
});

test("ook niet via het afrekenen naar het betaalscherm", async ({ page }) => {
  const verzoeken = await luister(page);
  await page.route("**/api/checkout", (r) => r.fulfill({ json: { ok: true, mode: "live", order: { orderNumber: "1", totalCents: 5800 }, redirect: "/bestelling/1?key=wc_order_geheim" } }));
  await page.addInitScript(() => localStorage.setItem("ss_cart_v1", JSON.stringify([{ productId: 23160, variationId: 1, qty: 1, name: "Hotel Verenkussen", variant: "", image: null, priceCents: 5800, href: "/product/hotel-verenkussen" }])));
  await beginInWinkel(page, "/afrekenen", verzoeken);
  // Zolang het formulier kort open staat wacht de site zelf even; zie components/afrekenen/Kassa.tsx.
  await bedienbaar(page);
  await page.getByLabel("Voornaam").fill("Test");
  await page.getByLabel("Achternaam").fill("Klant");
  await page.getByRole("textbox", { name: "Telefoonnummer" }).fill("8000000");
  await page.getByLabel("E-mailadres").fill("test@example.com");
  await bestelknop(page).click();
  await expect(page).toHaveURL("/bestelling/1?key=wc_order_geheim");
  expect(await nogMerk(page)).toBe(false);
  await niets(page, verzoeken);
});

test("Hotjar neemt het afrekenen nooit op: niet direct, niet via de winkelmand en niet via de terugknop", async ({ page }) => {
  test.skip(!METEN, "alleen met npm run test:meten");
  const verzoeken = await luister(page);
  await page.addInitScript((regel) => localStorage.setItem("ss_cart_v1", JSON.stringify([regel])), { productId: 23160, variationId: 1, qty: 1, name: "Hotel Verenkussen", variant: "", image: null, priceCents: 5800, href: "/product/hotel-verenkussen" });
  const opnieuw = async (hotjar: boolean) => {
    await diensten(page, verzoeken, hotjar);
    verzoeken.length = 0;
  };
  await page.goto("/afrekenen");
  await opnieuw(false);

  // Binnen de winkel door naar een andere pagina: daar mag hij wel.
  await page.locator("footer").getByRole("link", { name: "Veelgestelde vragen" }).locator("visible=true").click();
  await expect(page).toHaveURL("/veelgestelde-vragen");
  await expect.poll(() => globalen(page)).toContain("hj");
  verzoeken.length = 0;

  // De terugknop zou dezelfde pagina met Hotjar laten staan: afrekenen laadt dan zelf opnieuw, en maar één keer.
  let ladingen = 0;
  page.on("load", () => void ladingen++);
  await page.goBack();
  await expect.poll(() => ladingen).toBe(1);
  await expect(page).toHaveURL("/afrekenen");
  await opnieuw(false);
  expect(ladingen).toBe(1);

  await page.goto("/contact");
  await opnieuw(true);
  await page.getByRole("button", { name: /Winkelmand/ }).locator("visible=true").click();
  await page.getByRole("dialog", { name: "Je winkelmand" }).getByRole("button", { name: "Afrekenen" }).click();
  await expect(page).toHaveURL("/afrekenen");
  await opnieuw(false);
});

test("geen pagina van Mijn account wordt vooraf opgehaald", async ({ page }) => {
  await luister(page);
  const vooraf: string[] = [];
  page.on("request", (r) => void (r.headers()["next-router-prefetch"] && vooraf.push(new URL(r.url()).pathname)));
  await page.goto("/product/hotel-verenkussen");
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  // Andere links laadt Next wel vooraf: dan is dit meetmoment niet te vroeg.
  await expect.poll(() => vooraf).toContain("/contact");
  await rust(page);
  expect(vooraf.filter((pad) => pad.startsWith("/account"))).toEqual([]);
});

// Scripts van buiten wegen meer dan de hele pagina: ze mogen het laden nooit ophouden, en er mag niets door verloren gaan.
test("meetscripts wachten op de bezoeker; alles van daarvoor staat precies één keer in de wachtrij", async ({ page }) => {
  test.skip(!METEN, "alleen met npm run test:meten");
  const verzoeken = await luister(page);
  await page.goto("/product/hotel-verenkussen");
  await page.waitForTimeout(3000);
  expect(verzoeken).toEqual([]);
  // De eerste aanraking is meteen een klik naar een andere pagina: het slechtste geval.
  await page.locator("footer").getByRole("link", { name: "Veelgestelde vragen" }).locator("visible=true").evaluate((a: HTMLElement) => {
    a.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    a.click();
  });
  await expect(page).toHaveURL("/veelgestelde-vragen");
  await expect.poll(() => verzoeken.length).toBe(3);
  const wachtrij = await page.evaluate(() => ({
    meta: (window.fbq!.queue as unknown[][]).filter((a) => a[0] === "track").map((a) => a[1]),
    google: (window.dataLayer as ArrayLike<unknown>[]).filter((a) => a[0] === "event").map((a) => [a[1], (a[2] as { page_location?: string }).page_location?.replace(location.origin, "")]),
  }));
  expect(wachtrij.meta).toEqual(["PageView", "ViewContent", "PageView"]);
  expect(wachtrij.google).toEqual([["page_view", "/product/hotel-verenkussen"], ["view_item", undefined], ["page_view", "/veelgestelde-vragen"]]);
});

test("doet de bezoeker niets, dan laden de meetscripts na tien seconden toch", async ({ page }) => {
  test.skip(!METEN, "alleen met npm run test:meten");
  const verzoeken = await luister(page);
  await page.goto("/contact");
  await page.waitForTimeout(8000);
  expect(verzoeken).toEqual([]);
  await expect.poll(() => verzoeken.length, { timeout: 8000 }).toBe(3);
});

// Het script van Meta wordt hier nagebootst en komt pas na de bestelling binnen: het slechtste geval voor de wachtrij.
test("OrderSubmitted gaat nog weg voordat het betaalscherm laadt, nooit een Purchase en nooit de sleutel", async ({ page }) => {
  test.skip(!METEN, "alleen met npm run test:meten");
  const gemeld: URL[] = [];
  await page.route((url) => MEETDIENST.test(url.hostname), async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/fbevents.js")) {
      await new Promise((k) => setTimeout(k, 3200));
      return route.fulfill({
        contentType: "text/javascript",
        body: `(() => { const stuur = (...a) => { if (a[0].startsWith("track")) new Image().src = "https://www.facebook.com/tr?ev=" + a[1] + "&dl=" + encodeURIComponent(location.href) + "&cd=" + encodeURIComponent(JSON.stringify(a[2] ?? {})); };
          window.fbq.queue.forEach((a) => stuur(...a)); window.fbq.callMethod = stuur; })();`,
      }).catch(() => {});
    }
    if (url.pathname === "/tr") gemeld.push(url);
    return route.abort();
  });
  await page.route("**/api/checkout", (r) => r.fulfill({ json: { ok: true, mode: "live", order: { orderNumber: "1", totalCents: 5800 }, redirect: "/bestelling/1?key=wc_order_geheim" } }));
  await page.addInitScript(() => localStorage.getItem("ss_cart_v1") ?? localStorage.setItem("ss_cart_v1", JSON.stringify([{ productId: 23160, variationId: 1, qty: 1, name: "Hotel Verenkussen", variant: "", image: null, priceCents: 5800, href: "/product/hotel-verenkussen" }])));
  await page.goto("/afrekenen");
  await bedienbaar(page);
  await page.getByLabel("Voornaam").fill("Test");
  await page.getByLabel("Achternaam").fill("Klant");
  await page.getByRole("textbox", { name: "Telefoonnummer" }).fill("8000000");
  await page.getByLabel("E-mailadres").fill("test@example.com");
  await bestelknop(page).click();
  await expect(page).toHaveURL("/bestelling/1?key=wc_order_geheim", { timeout: 15_000 });
  expect(gemeld.map((u) => u.searchParams.get("ev"))).toEqual(["PageView", "InitiateCheckout", "OrderSubmitted"]);
  expect(JSON.parse(gemeld[2].searchParams.get("cd")!)).toEqual({ currency: "USD", value: 58, order_id: "1" });
  expect(gemeld.map(String).join(" ")).not.toContain("geheim");
});

test("een oude link met een sleutel op een winkelpagina wordt niet gemeten, een campagnelink wel", async ({ page }) => {
  const verzoeken = await luister(page);
  await page.goto("/?key=wc_order_geheim");
  await niets(page, verzoeken);
  await page.goto("/contact?utm_source=test&fbclid=x");
  await rust(page);
  if (METEN) await expect.poll(() => verzoeken.length).toBe(3);
  else expect(verzoeken).toEqual([]);
});

test("elke zone heeft een echte 404 met het eigen kader", async ({ page }) => {
  await luister(page);
  for (const [adres, kop, link] of [["/een/twee/drie", 1, 1], ["/account/bestaat-niet", 1, 1], ["/bestelling", 1, 1], ["/betalen", 0, 0], ["/betalen/1/2", 0, 0]] as const) {
    expect((await page.goto(adres))?.status(), adres).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Deze pagina bestaat niet");
    await expect(page, adres).toHaveTitle("Deze pagina bestaat niet | SleepStore");
    await expect(page.locator(".site-footer"), adres).toHaveCount(kop);
    await expect(page.getByRole("button", { name: /Winkelmand/ }).locator("visible=true"), adres).toHaveCount(link);
  }
});

test("sleutels en klantpagina's gaan nooit mee als vorige pagina", async ({ request }) => {
  for (const [adres, verwacht] of [["/account", "strict-origin"], ["/bestelling/1", "strict-origin"], ["/betalen/1", "strict-origin"]]) {
    const kop = (await request.get(adres)).headers();
    expect(kop["referrer-policy"], adres).toBe(verwacht);
    expect(kop["x-robots-tag"], adres).toContain("noindex");
    expect(kop["cache-control"], adres).toContain("no-store");
  }
});

test("van het betaalscherm en de betaalpagina gaat alleen het domein mee, nooit het pad of de sleutel", async ({ page, baseURL }) => {
  await luister(page);
  const vorige: string[] = [];
  page.on("request", (r) => void (r.headers().referer && vorige.push(r.headers().referer)));
  for (const adres of ["/bestelling/1?demo=open&key=wc_order_geheim", "/betalen/1?demo=open&code=geheimecode"]) {
    vorige.length = 0;
    await page.goto(adres);
    await page.waitForLoadState("networkidle");
    // Een gewone link en een verzoek van de pagina zelf: allebei zonder pad.
    await page.evaluate(() => fetch("/robots.txt"));
    await page.evaluate(() => void Object.assign(document.body.appendChild(document.createElement("a")), { href: "/contact" }).click());
    await page.waitForURL("/contact");
    expect(await page.evaluate(() => document.referrer), adres).toBe(`${baseURL}/`);
    expect(vorige.length, adres).toBeGreaterThan(0);
    for (const v of vorige.filter((x) => !x.endsWith("/contact"))) expect(v, adres).not.toMatch(/bestelling|betalen|geheim/);
  }
});
