import { describe, expect, it } from "vitest";
import { controleer, puntenInzet, puntenKorting } from "@/lib/view/afrekenen";
import { bewijsFout, MAX_BEWIJS } from "@/lib/view/bewijs";
import { inMunt, onderMunt, teKopieren } from "@/lib/view/munt";

const B = { usdCents: 12400, srd: 4836, eur: 115 };
const goed = { voornaam: "Ana", achternaam: "Bos", telefoon: "+597 8123456", email: "a@b.sr" };

describe("munten", () => {
  it("toont het bedrag per munt en kopieert alleen cijfers", () => {
    expect([inMunt("SRD", B), inMunt("USD", B), inMunt("EUR", B)]).toEqual(["SRD 4.836", "$124", "€115"]);
    expect(onderMunt("SRD", B)).toBe("4.836");
    expect([teKopieren("SRD", B), teKopieren("USD", B), teKopieren("EUR", B)]).toEqual(["4836", "124", "115"]);
    expect(teKopieren("USD", { ...B, usdCents: 123450 })).toBe("1234.50");
  });
});

describe("betaalbewijs", () => {
  const f = (name: string, type: string, size = 1000) => bewijsFout({ name, type, size });
  it("neemt foto's en pdf's aan, ook een heic zonder type", () => {
    expect(f("a.jpg", "image/jpeg")).toBeNull();
    expect(f("a.pdf", "application/pdf", MAX_BEWIJS)).toBeNull();
    expect(f("IMG_1.HEIC", "")).toBeNull();
  });
  it("weigert andere soorten, lege en te grote bestanden", () => {
    expect(f("a.docx", "application/msword")).toBe("soort");
    expect(f("foto.jpg", "text/html")).toBe("soort");
    expect(f("a.jpg", "image/jpeg", 0)).toBe("soort");
    expect(f("a.pdf", "application/pdf", MAX_BEWIJS + 1)).toBe("groot");
  });
});

describe("afrekenformulier", () => {
  it("is goed als alles klopt en vraagt het adres alleen bij bezorgen", () => {
    expect(controleer(goed, null)).toEqual({});
    expect(controleer(goed, " ")).toEqual({ straat: "Vul je straat en huisnummer in." });
  });
  it("noemt elk veld dat niet klopt", () => {
    expect(Object.keys(controleer({ voornaam: "", achternaam: " ", telefoon: "+597 12", email: "a@b" }, null))).toEqual(["voornaam", "achternaam", "telefoon", "email"]);
  });
});

describe("punten", () => {
  it("gaan per honderd, en de bestelling wordt nooit gratis", () => {
    expect(puntenInzet(147, 12400)).toBe(100);
    expect(puntenInzet(99, 12400)).toBe(0);
    expect(puntenInzet(250, 12400)).toBe(200);
    expect(puntenInzet(1000, 1300)).toBe(200);
    expect(puntenInzet(1000, 1000)).toBe(100);
    expect(puntenInzet(100, 500)).toBe(0);
    expect(puntenKorting(200)).toBe(1000);
  });
});
