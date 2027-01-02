import { expect, test } from "@playwright/test";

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
  await expect(d.getByText("We stuurden een code via WhatsApp naar +597 8123456.")).toBeVisible();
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
  await expect(punten.getByText("SS-7K3M-Q9PD")).toBeVisible();
  await expect(punten.getByText("Nog 53 punten tot je volgende korting.")).toBeVisible();

  const gegevens = page.locator("#gegevens");
  await gegevens.getByRole("button", { name: "WhatsApp nummer wijzigen" }).click();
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
