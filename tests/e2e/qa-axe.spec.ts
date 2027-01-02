// Toegankelijkheid met axe (WCAG 2.2 A en AA, plus "best practice" als waarschuwing in de uitvoer), op elke pagina en in elk venster.
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { inloggen, naarAfrekenen, eigenAdres, bestelknop } from "./betaalreis";
import { BREEDTES, PRIVE, WINKEL } from "./qa-paginas";

// Een half ingevlogen venster geeft een verkeerd contrast.
test.use({ contextOptions: { reducedMotion: "reduce" } });

async function schoon(page: Page, naam: string) {
  await page.waitForTimeout(500);
  const alles = await new AxeBuilder({ page }).options({ rules: { "label-content-name-mismatch": { enabled: true } } }).analyze();
  const regel = (v: (typeof alles.violations)[number]) => `${v.id} (${v.impact}, ${v.nodes.length}x): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`;
  const hard = alles.violations.filter((v) => v.tags.some((t) => /^wcag/.test(t)));
  const zacht = alles.violations.filter((v) => !hard.includes(v));
  if (zacht.length) test.info().annotations.push({ type: "best practice", description: `${naam}: ${zacht.map(regel).join("; ")}` });
  if (process.env.AXE_UIT) (await import("node:fs")).appendFileSync(process.env.AXE_UIT, `${naam}\t${page.viewportSize()?.width}\t${hard.map(regel).join("; ") || "-"}\t${zacht.map(regel).join("; ") || "-"}\n`);
  expect.soft(hard.map(regel), naam).toEqual([]);
}

for (const [width, height] of BREEDTES) {
  test.describe(`${width} breed`, () => {
    test.use({ viewport: { width, height } });
    for (const [naam, pad] of [...WINKEL, ...PRIVE])
      test(`axe ${naam}`, async ({ page }) => {
        await page.goto(pad);
        await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
        await schoon(page, naam);
      });

    test("axe vensters op de productpagina", async ({ page }) => {
      await page.goto("/product/signature-4-delige-beddengoedset-desert-brown");
      const venster = page.locator("dialog[open]");
      const open = async (naam: string, doe: () => Promise<void>) => {
        await doe();
        await expect(venster.last(), naam).toBeVisible();
        await schoon(page, naam);
        await page.keyboard.press("Escape");
        await expect(venster, naam).toHaveCount(0);
      };
      await open("venster maathulp", () => page.getByRole("button", { name: "Maathulp" }).click());
      await open("venster uitleg punten", () => page.getByRole("button", { name: /^Verdien/ }).click());
      await open("venster grote foto", () => page.getByRole("button", { name: /^Vergroot foto 1/ }).click());
      await open("venster toegevoegd", () => page.locator("main").getByRole("button", { name: /^In winkelmand/ }).first().click());
      await open("venster winkelmand", () => page.locator("header").getByRole("button", { name: /^Winkelmand/ }).click());
      if (width < 1000) {
        await open("venster menu", () => page.getByRole("button", { name: "Menu openen" }).click());
      } else {
        await open("venster zoeken", () => page.locator("header").getByRole("link", { name: "Zoeken" }).click());
        await open("venster inloggen", () => page.locator("header").getByRole("link", { name: "Mijn account" }).click());
      }
    });

    test("axe kies je maat, lege winkelmand en filters", async ({ page }) => {
      await page.goto("/hoeslakens");
      await page.getByRole("button", { name: /^Waterdicht hoeslaken: kies je maat/i }).click();
      await expect(page.locator("dialog[open]")).toBeVisible();
      await schoon(page, "venster kies je maat");
      await page.keyboard.press("Escape");
      await page.locator("header").getByRole("button", { name: /^Winkelmand/ }).click();
      await expect(page.locator("dialog[open]")).toBeVisible();
      await schoon(page, "venster lege winkelmand");
    });

    test("axe afrekenen", async ({ page }) => {
      await naarAfrekenen(page);
      await schoon(page, "afrekenen");
      await page.getByRole("radio", { name: /Bezorging op zaterdag/ }).check({ force: true });
      await bestelknop(page).click();
      await expect(page.getByText("Controleer de gemarkeerde velden.")).toBeVisible();
      await schoon(page, "afrekenen met fouten en bezorgen");
      await page.getByRole("radio", { name: /Ophalen/ }).check({ force: true });
      await page.getByRole("radio", { name: /Betalen in de winkel/ }).check({ force: true });
      await schoon(page, "afrekenen, betalen in de winkel");
    });

    test("axe Mijn account", async ({ page }) => {
      await eigenAdres(page);
      await page.goto("/account");
      await page.getByLabel("WhatsApp nummer", { exact: true }).fill("8123456");
      await page.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
      await expect(page.getByLabel("Code", { exact: true })).toBeVisible();
      await schoon(page, "inloggen, code");
      await page.goto("/account");
      await inloggen(page);
      await expect(page.getByRole("heading", { name: "Mijn account" })).toBeVisible();
      await schoon(page, "account, punten");
      await page.goto("/account?deel=bestellingen");
      await schoon(page, "account, eerste deel via adres");
      for (const deel of ["Bestellingen", "Gegevens"]) {
        await page.getByRole("main").getByRole("link", { name: deel, exact: true }).click();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        await schoon(page, `account, ${deel.toLowerCase()}`);
      }
    });
  });
}
