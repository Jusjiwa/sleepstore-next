import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAMILIES } from "@/config/structure";
import { textEm, twoLineEm } from "@/lib/heading-fit";

describe("koppen: op een telefoon nooit meer dan twee regels", () => {
  it("rekent de breedte van een regel uit met de maten van het titelfont", () => {
    // In de browser gemeten: 449 px bij 36 px letter.
    expect(textEm("Dutch Caribbean Bedding") * 36).toBeCloseTo(449, 0);
    // Onbekende tekens tellen ruim mee, zodat een kop eerder te klein dan te groot uitvalt.
    expect(textEm("Ж")).toBeGreaterThan(textEm("M") - 0.2);
  });

  it("kiest de gunstigste verdeling over twee regels", () => {
    const title = "Deluxe Katoen Percale Dekbedset";
    expect(twoLineEm(title)).toBeCloseTo(Math.max(textEm("Deluxe Katoen"), textEm("Percale Dekbedset")), 5);
    // Twee regels zijn nooit breder dan alles op één regel; één woord kan niet worden gesplitst.
    expect(twoLineEm(title)).toBeLessThan(textEm(title));
    expect(twoLineEm("Afrekenen")).toBe(textEm("Afrekenen"));
    // Vaste regels (merk boven productnaam): de breedste regel telt.
    expect(twoLineEm(["Dutch Caribbean Bedding", "CryoTex™ OrthiFlex Pillow"])).toBeCloseTo(textEm("CryoTex™ OrthiFlex Pillow"), 5);
  });

  it("houdt elke producttitel leesbaar op de smalste telefoon (288 px breed bij een scherm van 320 px)", () => {
    for (const { title: name } of FAMILIES) {
      const size = Math.min(30, 288 / (twoLineEm(name) * 1.04));
      expect(size, name).toBeGreaterThanOrEqual(20);
    }
  });

  it("laat elke kop via het gedeelde onderdeel Heading lopen", () => {
    // Uitzondering: de titel van de winkelmand bevat het aantal artikelen in een eigen stijl en is altijd kort.
    const allowed = new Set(["src/components/Heading.tsx", "src/components/cart/CartPopup.tsx"]);
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else if (name.endsWith(".tsx")) {
          const file = full.replace(/\\/g, "/");
          if (allowed.has(file) || file.includes("/dev/")) continue;
          if (/<h[123][\s>]/.test(readFileSync(full, "utf8"))) offenders.push(file);
        }
      }
    };
    walk("src");
    expect(offenders).toEqual([]);
    expect((readFileSync("src/components/cart/CartPopup.tsx", "utf8").match(/<h[123][\s>]/g) ?? []).length).toBe(1);
  });
});
