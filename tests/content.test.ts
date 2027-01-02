import { describe, expect, it } from "vitest";
import { parseContent, parseDescription, parseShortDescription, plain, safeUrl, specRows } from "@/lib/catalog/content";
import { sortVariations } from "@/lib/catalog/format";
import { colorGroup, sortSizes } from "@/lib/catalog/card";

describe("productteksten uit WooCommerce", () => {
  it("maakt platte tekst en haalt leveranciersnamen en opmaak weg", () => {
    expect(plain("<p>Zacht &amp; <strong>ademend</strong> – ideaal</p>")).toBe("Zacht & ademend, ideaal");
    expect(plain("Dreamhouse dekbed")).toBe("dekbed");
    expect(["Dream House dekbed", "Prima Vera dekbed", "prima-vera dekbed"].map(plain)).toEqual(["dekbed", "dekbed", "dekbed"]);
    expect(plain("<style>.a{color:red}</style>Tekst")).toBe("Tekst");
    expect(plain("a { b }")).toBe("");
    expect(plain("CryoTex™ kussen")).toBe("CryoTex© kussen");
  });

  it("leest uitklappers en het overzicht uit de korte omschrijving", () => {
    const html = `<details open><summary>Overzicht</summary><div><p>Een fijn laken.</p></div></details>
      <details><summary>Materialen</summary><div><ul><li><strong>Materiaal:</strong> 100% katoen</li><li>Ademend</li></ul></div></details>
      <div class="vraag-card"><h3>Hulp of advies nodig?</h3></div>`;
    const out = parseShortDescription(html);
    expect(out.intro).toBe("Een fijn laken.");
    expect(out.details).toEqual([{ title: "Materialen", paragraphs: [], items: ["Materiaal: 100% katoen", "Ademend"] }]);
  });

  it("maakt verhaalblokken met de foto uit dezelfde kolom", () => {
    const html = `<div class="wp-block-columns"><div><p class="title"><strong>Pasvorm</strong></p><h2>Nooit Meer Een Losse Hoek</h2>
      <p>Dankzij het elastiek rondom sluit het laken strak aan om elk matras.</p></div>
      <div><figure><img alt="" src="https://sleepstore.sr/wp-content/uploads/2025/07/a.webp"></figure></div></div>
      <div class="wp-block-columns"><div><figure><img src="https://sleepstore.sr/wp-content/uploads/2025/07/b.webp"></figure></div>
      <div><h2>Comfort Dat Je Voelt</h2><p>Fijn gebreid voor een extra zachte en ademende structuur.</p></div></div>
      <h2>Productspecificaties:</h2><ul><li>Materiaal: katoen</li></ul>`;
    const out = parseDescription(html);
    expect(out.story.map((s) => [s.title, s.image])).toEqual([
      ["Nooit meer een losse hoek.", "https://sleepstore.sr/wp-content/uploads/2025/07/a.webp"],
      ["Comfort dat je voelt.", "https://sleepstore.sr/wp-content/uploads/2025/07/b.webp"],
    ]);
    expect(out.details).toEqual([{ title: "Productspecificaties", paragraphs: [], items: ["Materiaal: katoen"] }]);
  });

  it("laat scripts, links van buiten en lege teksten nooit door", () => {
    const out = parseContent("", `<h2>Titel</h2><p>Een nette alinea van voldoende lengte voor het verhaal.</p><script>alert(1)</script><img src="javascript:alert(1)"><img src="https://evil.example/x.jpg">`);
    expect(out.story).toHaveLength(1);
    expect(out.story[0].image).toBeNull();
    expect(JSON.stringify(out)).not.toMatch(/script|javascript|evil/);
  });

  it("maakt adressen met bijzondere tekens veilig en doet dat maar één keer", () => {
    const url = safeUrl("https://sleepstore.sr/wp-content/uploads/CryoTex™-1.webp");
    expect(url).toBe("https://sleepstore.sr/wp-content/uploads/CryoTex%E2%84%A2-1.webp");
    expect(safeUrl(url)).toBe(url);
  });

  it("toont alleen kenmerken die geen keuze zijn als specificatie", () => {
    expect(specRows([{ name: "Maat", values: ["140 x 200"], variation: true }, { name: "Hoekhoogte", values: ["30 cm", "40 cm"], variation: false }, { name: "Leeg", values: [], variation: false }])).toEqual([["Hoekhoogte", "30 cm, 40 cm"]]);
  });
});

describe("varianten en filters", () => {
  it("zet de kleinste maat en daarna de laagste prijs vooraan", () => {
    const v = (Maat: string | undefined, priceCents: number): { attributes: Record<string, string>; priceCents: number } => ({ attributes: Maat ? { Maat } : { Aantal: String(priceCents) }, priceCents });
    expect(sortVariations([v("190/200 x 200/220 cm", 3000), v("80/100 x 200 cm", 1300), v("140 x 200 cm", 1900)]).map((x) => x.priceCents)).toEqual([1300, 1900, 3000]);
    expect(sortVariations([v(undefined, 20800), v(undefined, 5200)]).map((x) => x.priceCents)).toEqual([5200, 20800]);
  });

  it("groepeert kleuren en sorteert maten", () => {
    expect(colorGroup("Pastel blauw")).toBe("Blauw");
    expect(colorGroup("Desert Brown")).toBe("Bruin en beige");
    expect(colorGroup("")).toBe("");
    expect(sortSizes(["160/180 × 200 cm", "80/100 × 200 cm", "140 × 220 cm", "140 × 200 cm", "80/100 × 200 cm"])).toEqual(["80/100 × 200 cm", "140 × 200 cm", "140 × 220 cm", "160/180 × 200 cm"]);
  });
});
