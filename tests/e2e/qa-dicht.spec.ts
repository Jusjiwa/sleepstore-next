// De site buiten de demo met bestellen nog dicht (LIVE_CHECKOUT_ENABLED staat niet aan), tegen de nagebootste winkel. Draait als
// laatste in scripts/qa.mts: die start de site dan opnieuw met die instelling.
import { expect, test } from "@playwright/test";
import { openKassa } from "./betaalreis";
import { BREEDTES } from "./qa-paginas";

test.skip(process.env.QA !== "dicht", "alleen via scripts/qa.mts");
test.use({ ignoreHTTPSErrors: true });

for (const [width, height] of BREEDTES)
  test(`bestellen is dicht: dat staat er meteen, met bellen en WhatsApp als uitweg, en er is niets in te vullen, ${width} breed`, async ({ page }) => {
    await page.context().route((u) => /^https?:$/.test(u.protocol) && !["localhost", "127.0.0.1"].includes(u.hostname), (r) => r.abort());
    await page.setViewportSize({ width, height });
    await openKassa(page);
    const main = page.locator("main");
    await expect(main.getByText("Online bestellen is nog niet mogelijk. Bestel via WhatsApp of kom langs in onze winkel.")).toBeInViewport();
    await expect(main.getByRole("link", { name: "WhatsApp ons" })).toBeInViewport();
    await expect(main.getByRole("link", { name: "WhatsApp ons" })).toHaveAttribute("href", /wa\.me\/31850602269/);
    await expect(main.getByRole("link", { name: "Bel 468 000" })).toBeInViewport();
    await expect(main.getByText("Hotel Verenkussen").first()).toBeVisible();
    await expect(main.locator("form, input, select")).toHaveCount(0);
    await expect(main.getByRole("button", { name: /inloggen|bestel/i })).toHaveCount(0);
  });
