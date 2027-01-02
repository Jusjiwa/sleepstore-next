// Gedeeld door de tests van het afrekenen, het betaalscherm, het account en de productpagina.
import { expect, type Page } from "@playwright/test";

export const KUSSEN = { productId: 23160, variationId: 23192, qty: 1, name: "Hotel Verenkussen", variant: "", image: null, priceCents: 4800, href: "/product/hotel-verenkussen" };
export const PREORDER = { productId: 19021, variationId: 19122, qty: 1, name: "Memory Foam Pillow", variant: "1 kussen", image: null, priceCents: 5800, href: "/product/cryotex-cooling-pillow" };

/** De server telt pogingen per internetadres: elke test een eigen adres, anders houden ze elkaar tegen. */
export const eigenAdres = (page: Page) => page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join(".")}` });

/** Het formulier van /afrekenen staat er al voor de mand is gelezen; pas daarna is het te bedienen. Playwright typt ook in een veld dat inert is, een klant kan dat niet. */
export const bedienbaar = (page: Page) => expect(page.locator("main [inert]")).toHaveCount(0);

/** Opent /afrekenen met deze regels in de mand. */
export async function openKassa(page: Page, regels: object[] = [KUSSEN]) {
  await eigenAdres(page);
  await page.goto("/contact");
  await page.evaluate((r) => localStorage.setItem("ss_cart_v1", JSON.stringify(r)), regels);
  await page.goto("/afrekenen");
  await bedienbaar(page);
}
export async function naarAfrekenen(page: Page, regels?: object[]) {
  await openKassa(page, regels);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Afrekenen");
  await expect(page.getByLabel("Voornaam")).toBeVisible();
}

export async function vulIn(page: Page) {
  await bedienbaar(page);
  await page.getByLabel("Voornaam").fill("Ana");
  await page.getByLabel("Achternaam").fill("Bos");
  await page.getByRole("textbox", { name: "Telefoonnummer" }).fill("8123456");
  await page.getByLabel("E-mailadres").fill("ana@example.com");
}
export const bestelknop = (page: Page) => page.locator("main form:not(dialog form) button[type=submit]");
export const melding = (page: Page) => page.locator("main form").getByRole("alert").last();

/** Met de code van de demo. */
export const inloggen = async (plek: Pick<Page, "getByLabel" | "getByRole">, nummer = "8123456") => {
  await plek.getByLabel("WhatsApp nummer", { exact: true }).fill(nummer);
  await plek.getByRole("button", { name: "Stuur code via WhatsApp" }).click();
  await plek.getByLabel("Code", { exact: true }).fill("123456");
  await plek.getByRole("button", { name: "Inloggen", exact: true }).click();
};

/** Echte bestanden, in de browser gemaakt. `vol` is ruis en dus groot. */
export async function foto(page: Page, type: "image/jpeg" | "image/png", breed: number, hoog: number, vol = false) {
  const b64 = await page.evaluate(
    async ([t, w, h, ruis]) => {
      const doek = document.createElement("canvas");
      doek.width = w as number;
      doek.height = h as number;
      const pen = doek.getContext("2d")!;
      if (ruis) {
        const d = pen.createImageData(doek.width, doek.height);
        for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 255;
        pen.putImageData(d, 0, 0);
      } else pen.fillRect(0, 0, doek.width / 2, doek.height);
      const blob = await new Promise<Blob>((k) => doek.toBlob((b) => k(b!), t as string, 0.95));
      return new Promise<string>((k) => {
        const r = new FileReader();
        r.onload = () => k((r.result as string).split(",")[1]);
        r.readAsDataURL(blob);
      });
    },
    [type, breed, hoog, vol] as const,
  );
  return Buffer.from(b64, "base64");
}
