// De hero van de homepage in zijn twee toestanden. In de demo is het kussen op nalevering, dus de homepage heeft de neutrale tekst; de
// andere staat op /ontwikkel/hero. Dat de homepage de voorraad van de winkel volgt staat in qa-winkel.spec.ts.
import { expect, test } from "@playwright/test";

const TOESTANDEN = [
  ["/", "Memory Foam Pillow", "Afstelbaar naar jouw eigen voorkeur. Verkoelend door CryoTex©."],
  ["/ontwikkel/hero", "Onze favoriet is terug", "Het Memory Foam kussen ligt weer klaar."],
] as const;

for (const [pad, titel, tekst] of TOESTANDEN) {
  test(`${titel}: één h1, hooguit twee regels, niets verspringt`, async ({ page, request }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { cls: number };
      w.cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (w.cls += (e as unknown as { value: number }).value))).observe({ type: "layout-shift", buffered: true });
    });
    // De tekst staat al in wat de server stuurt, en alleen deze.
    const html = await (await request.get(pad)).text();
    for (const [, andere] of TOESTANDEN) expect(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)![1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ") === andere).toBe(andere === titel);
    for (const width of [360, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(pad, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      const h1 = page.getByRole("main").getByRole("heading", { level: 1 });
      await expect(h1).toHaveCount(1);
      await expect(h1).toHaveText(titel);
      await expect(page.getByText(tekst).filter({ visible: true })).toHaveCount(1);
      await expect(page.getByRole("link", { name: "Bekijk kussen", exact: true }).first()).toHaveAttribute("href", "/product/cryotex-cooling-pillow");
      const maat = await h1.evaluate((el) => {
        const tekst = el.querySelector("span")!;
        return { regels: tekst.getBoundingClientRect().height / parseFloat(getComputedStyle(tekst).lineHeight), past: tekst.scrollWidth <= tekst.clientWidth + 1 };
      });
      expect(Math.round(maat.regels), `regels op ${width}`).toBeLessThanOrEqual(2);
      expect(maat.past, `breedte op ${width}`).toBe(true);
      expect(await page.evaluate(() => (window as unknown as { cls: number }).cls), `verspringen op ${width}`).toBeLessThan(0.01);
    }
  });
}
