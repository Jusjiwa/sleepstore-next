// De losse pagina's: contact, recensies, vragen en voorwaarden.
import { expect, test } from "@playwright/test";

test("contact: alle vijf regels, met werkende adressen", async ({ page }) => {
  await page.goto("/contact");
  await expect(page).toHaveTitle("Contact en openingstijden | SleepStore");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "468 000" })).toHaveAttribute("href", "tel:+597468000");
  await expect(main.getByRole("link", { name: "WhatsApp ons" })).toHaveAttribute("href", /^https:\/\/wa\.me\/31850602269/);
  await expect(main.getByRole("link", { name: "klantenservice@sleepstore.sr" })).toHaveAttribute("href", "mailto:klantenservice@sleepstore.sr");
  await expect(main.locator("dl dt")).toHaveText(["Bellen", "WhatsApp", "E-mail", "Winkel", "Openingstijden"]);
});

test("recensies: twaalf, daarna meer, focus op de eerste nieuwe kaart", async ({ page }) => {
  await page.goto("/recensies");
  const kaarten = page.getByRole("main").locator("article");
  await expect(kaarten).toHaveCount(12);
  await expect(page.getByRole("main")).toContainText(/4\.9\/5\s*19 recensies en 10\.000\+ tevreden klanten/);
  await page.getByRole("button", { name: "Toon meer" }).press("Enter");
  await expect(kaarten).toHaveCount(17);
  await expect(page.getByRole("button", { name: "Toon meer" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toContain("Jane Alladin");
});

test("recensies: geen cijfers of sterren in gestructureerde data", async ({ request }) => {
  for (const pad of ["/recensies", "/veelgestelde-vragen", "/contact"]) expect(await (await request.get(pad)).text()).not.toMatch(/aggregateRating|ratingValue|FAQPage/);
});

test("vragen: alleen de eerste open, elke groep is een anker", async ({ page }) => {
  await page.goto("/veelgestelde-vragen");
  const main = page.getByRole("main");
  await expect(main.locator("details")).toHaveCount(18);
  await expect(main.locator("details[open]")).toHaveCount(1);
  await main.getByText("Wat kost bezorgen?").click();
  await expect(main.getByText("Bezorgen op zaterdag in Paramaribo kost SRD 390 ($10).")).toBeVisible();
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", { name: "Ruilen en terugbrengen" }).click();
  await expect(page).toHaveURL(/#ruilen-en-terugbrengen$/);
  const kop = main.getByRole("heading", { level: 2, name: "Ruilen en terugbrengen" });
  await expect(kop).toBeInViewport();
  const top = (await kop.boundingBox())!.y;
  const onderHeader = await page.getByRole("banner").evaluate((h) => h.getBoundingClientRect().bottom);
  expect(top).toBeGreaterThanOrEqual(onderHeader);
});

test("voorwaarden: tien genummerde artikelen en eigen metadata", async ({ page }) => {
  await page.goto("/algemene-voorwaarden");
  const koppen = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(koppen).toHaveCount(10);
  await expect(koppen.first()).toHaveText("1. Voor wie gelden deze voorwaarden?");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/algemene-voorwaarden$/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", /\/algemene-voorwaarden$/);
});
