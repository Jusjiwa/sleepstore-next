import { expect, test } from "@playwright/test";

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
  await deel.getByRole("radio", { name: /SRD/ }).check({ force: true });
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
  // Bewijs binnen: niets meer te betalen en geen WhatsApp knop.
  await expect(deel.getByText("11709936")).toHaveCount(0);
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
