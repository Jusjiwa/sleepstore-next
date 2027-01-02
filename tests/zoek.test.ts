import { describe, expect, it } from "vitest";
import { zoek, type ZoekBron } from "@/lib/view/zoek";

const product = (naam: string, categorie = "", uitverkocht = false, tekst = "") => ({ naam, categorie, tekst, uitverkocht, href: "/", beeld: null, srd: 1 });
const bron: ZoekBron = {
  producten: [product("Hoteldekbed Percale Katoen", "Dekbedden", true), product("Cooling Dekbed", "Dekbedden"), product("Crème Jacquard", "Sierkussens"), product("Jersey hoeslaken", "Hoeslakens", false, "Wit Rood")],
  categorieen: [{ naam: "Dekbedden", href: "/dekbedden" }, { naam: "Dekbedovertrekken", href: "/dekbedovertrekken" }, { naam: "Hoeslakens", href: "/hoeslakens" }],
};
const namen = (vraag: string) => zoek(bron, vraag)?.producten.map((p) => p.naam);

describe("zoeken tijdens het typen", () => {
  it("vindt niets te doen bij leeg of één letter", () => {
    expect(zoek(bron, "")).toBeNull();
    expect(zoek(bron, " d ")).toBeNull();
  });
  it("vindt categorieën en producten, uitverkocht achteraan", () => {
    expect(zoek(bron, "dekbed")?.categorieen.map((c) => c.naam)).toEqual(["Dekbedden", "Dekbedovertrekken"]);
    expect(namen("dekbed")).toEqual(["Cooling Dekbed", "Hoteldekbed Percale Katoen"]);
  });
  it("let niet op meervoud, hoofdletters, accenten en volgorde", () => {
    expect(namen("Hoeslakens")).toEqual(["Jersey hoeslaken"]);
    expect(namen("creme")).toEqual(["Crème Jacquard"]);
    expect(namen("rood jersey")).toEqual(["Jersey hoeslaken"]);
  });
  it("zet bij kussen de hoofdkussens vooraan, dan wat er alleen kussen in de naam heeft, dan de rest", () => {
    const kussens: ZoekBron = {
      producten: [
        product("Percale Dekbedset", "Dekbedden", false, "2 kussenslopen inbegrepen"),
        product("Katoenen kussensloop", "Kussenslopen"),
        product("OrthiFlex Pillow", "Hoofdkussens", true),
        product("Memory Foam Pillow", "Hoofdkussens"),
        product("Hotel Verenkussen", "Hoofdkussens"),
      ],
      categorieen: [{ naam: "Kussenslopen", href: "/kussenslopen" }, { naam: "Hoofdkussens", href: "/hoofdkussens" }],
    };
    const r = zoek(kussens, "kussen")!;
    expect(r.producten.map((p) => p.naam)).toEqual(["Hotel Verenkussen", "Memory Foam Pillow", "Katoenen kussensloop", "Percale Dekbedset", "OrthiFlex Pillow"]);
    expect(r.categorieen.map((c) => c.naam)).toEqual(["Hoofdkussens", "Kussenslopen"]);
    expect(zoek(kussens, "kussens")!.producten).toEqual(r.producten);
    // Een typefout geeft dezelfde volgorde.
    expect(zoek(kussens, "kusen")!.producten.map((p) => p.naam).slice(0, 3)).toEqual(["Hotel Verenkussen", "Memory Foam Pillow", "Katoenen kussensloop"]);
  });
  it("vangt één typefout op vanaf vier letters, en niet meer", () => {
    for (const fout of ["hoeslakn", "hoelsaken", "hoeslakken", "hoeslaaken", "hoeslakem", "jersy hoeslaken"]) expect(namen(fout), fout).toEqual(["Jersey hoeslaken"]);
    expect(namen("dekbet")).toEqual(["Cooling Dekbed", "Hoteldekbed Percale Katoen"]);
    for (const niets of ["hoslakn", "roo", "rok", "fiets", "xersex"]) expect(namen(niets), niets).toEqual(niets === "roo" ? ["Jersey hoeslaken"] : []);
  });
  it("zoekt alleen met een typefout als er precies niets past", () => {
    expect(namen("wit")).toEqual(["Jersey hoeslaken"]);
    expect(namen("percale")).toEqual(["Hoteldekbed Percale Katoen"]);
  });
  it("geeft lege lijsten als niets past", () => {
    expect(zoek(bron, "matras")).toEqual({ producten: [], categorieen: [] });
  });
});
