import { describe, expect, it } from "vitest";
import { zoek, type ZoekBron } from "@/lib/view/zoek";

const product = (naam: string, tekst = "", uitverkocht = false) => ({ naam, tekst, uitverkocht, href: "/", beeld: null, srd: 1 });
const bron: ZoekBron = {
  producten: [product("Hoteldekbed Percale Katoen", "Dekbedden", true), product("Cooling Dekbed", "Dekbedden"), product("Crème Jacquard", "Sierkussens"), product("Jersey hoeslaken", "Hoeslakens Wit Rood")],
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
  it("geeft lege lijsten als niets past", () => {
    expect(zoek(bron, "matras")).toEqual({ producten: [], categorieen: [] });
  });
});
