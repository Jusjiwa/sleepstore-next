import { describe, expect, it } from "vitest";
import { metKoers, alsTotaal, inMunt, inMunten, muntenVan, onderMunt } from "@/lib/view/munt";
import { betaaladres, controleer, tegenslag } from "@/lib/view/afrekenen";
import { BEWIJS_SOORTEN, bewijsFout, standVan, teVerkleinen, uploadFout } from "@/lib/view/bewijs";
import { bestelregels } from "@/lib/view/bestelregels";
import { PROOF_MAX_BYTES, type PaymentProof } from "@/lib/payment";
import { RATES } from "@/lib/money";

const B = { usdCents: 12400, srd: 4836, eur: 115 };
const goed = { voornaam: "Ana", achternaam: "Bos", telefoon: "+597 8123456", email: "a@b.sr" };

describe("munten", () => {
  it("toont het bedrag per munt", () => {
    expect([inMunt("SRD", B), inMunt("USD", B), inMunt("EUR", B)]).toEqual(["SRD 4.836", "$124", "€115"]);
    expect(onderMunt("SRD", B)).toBe("4.836");
  });
  it("rekent één totaal om, en blijft zonder koers bij dollars", () => {
    expect(inMunten(12400, RATES)).toEqual({ ...B, eur: 114 });
    const zonder = inMunten(12400, null);
    expect(muntenVan(zonder)).toEqual(["USD"]);
    expect(inMunt("SRD", zonder)).toBe("$124");
    expect(metKoers(null)(2500)).toEqual({ srd: "$25", usd: "" });
  });
  it("toont regels van een bestelling in de verhouding van het totaal van de server", () => {
    expect(alsTotaal({ usdCents: 10000, srd: 4000, eur: null })(2500)).toEqual({ srd: "SRD 1.000", usd: "($25)" });
    expect(alsTotaal({ usdCents: 10000, srd: null, eur: null })(2500)).toEqual({ srd: "$25", usd: "" });
  });
});

describe("betaalbewijs", () => {
  const f = (name: string, type: string, size = 1000) => bewijsFout({ name, type, size });
  it("neemt foto's en pdf's aan, ook een heic zonder type", () => {
    expect(f("a.jpg", "image/jpeg")).toBeNull();
    expect(f("a.pdf", "application/pdf", PROOF_MAX_BYTES)).toBeNull();
    expect(f("IMG_1.HEIC", "")).toBeNull();
    // De kiezer biedt heic niet aan: dan maakt een iPhone er zelf een jpg van.
    expect(BEWIJS_SOORTEN).not.toMatch(/hei[cf]/i);
  });
  it("weigert andere soorten, lege en te grote bestanden", () => {
    expect(f("a.docx", "application/msword")).toBe("soort");
    expect(f("foto.jpg", "text/html")).toBe("soort");
    expect(f("a.jpg", "image/jpeg", 0)).toBe("soort");
    expect(f("a.pdf", "application/pdf", PROOF_MAX_BYTES + 1)).toBe("groot");
  });
  it("maakt alleen kleiner wat elke browser kan lezen", () => {
    expect(["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf", ""].filter((type) => teVerkleinen({ type }))).toEqual(["image/jpeg", "image/png", "image/webp"]);
  });
  it("zet een fout van de server om in onze eigen tekst, of laat die van de server staan", () => {
    expect(uploadFout("ssc_proof_type", "x")).toEqual({ fout: "soort" });
    expect(uploadFout("network", "x")).toEqual({ fout: "verbinding" });
    expect(uploadFout("ssc_proof_max", "Er hangen al 5 bewijzen.")).toEqual({ fout: "verbinding", tekst: "Er hangen al 5 bewijzen." });
  });

  const bewijs = (id: number, extra: Partial<PaymentProof> = {}): PaymentProof => ({ id, at: `2027-01-0${id}T12:00:00Z`, status: "new", mine: true, pdf: false, ...extra });
  it("laat alleen het eigen bewijs wijzigen, of elk eigen bewijs als de klant is ingelogd", () => {
    expect(standVan([], null, false)).toEqual({ stand: { soort: "leeg" }, id: null });
    expect(standVan([bewijs(1)], null, false)).toMatchObject({ stand: { soort: "ontvangen", vast: true }, id: null });
    expect(standVan([bewijs(1)], 1, false)).toMatchObject({ stand: { soort: "ontvangen", vast: false }, id: 1 });
    expect(standVan([bewijs(1)], null, true)).toMatchObject({ stand: { vast: false }, id: 1 });
    // Van iemand anders of al gecontroleerd: nooit.
    expect(standVan([bewijs(1, { mine: false })], 1, true).id).toBeNull();
    expect(standVan([bewijs(1, { status: "ok" })], 1, true).id).toBeNull();
    // Het eigen bewijs gaat voor een nieuwer bewijs van een ander.
    expect(standVan([bewijs(1), bewijs(2, { mine: false })], 1, false).id).toBe(1);
  });
  it("vraagt pas om een nieuw bewijs als alles is afgekeurd", () => {
    const af = bewijs(1, { status: "rejected", reason: "amount" });
    expect(standVan([af], null, false).stand).toEqual({ soort: "afgekeurd", reden: "amount" });
    expect(standVan([af, bewijs(2)], null, false).stand.soort).toBe("ontvangen");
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

describe("als bestellen niet lukt", () => {
  const regels = [{ productId: 7431, variationId: 7434, name: "Jersey hoeslaken" }];
  const mis = (extra: object) => tegenslag({ ok: false, code: "unavailable", message: "Tekst.", ...extra } as Parameters<typeof tegenslag>[0], regels);
  it("zet de velden van de server op de velden van het scherm", () => {
    expect(mis({ code: "validation", fields: { "customer.email": "Fout.", "fulfilment.street": "Straat.", iets: "x" } }).velden).toEqual({ email: "Fout.", straat: "Straat." });
  });
  it("wijst de regel aan die niet op voorraad is, live en in de demo", () => {
    for (const lines of ["7431:7434", "Jersey Hoeslaken Wit, 160/180 × 200 cm"]) expect(mis({ code: "out_of_stock", fields: { lines } })).toMatchObject({ regel: "7431:7434", tekst: "Jersey hoeslaken is niet (genoeg) op voorraad. Pas je winkelmand aan." });
    expect(mis({ code: "out_of_stock", fields: { lines: "9:9" } })).toEqual({ soort: "out_of_stock", tekst: "Tekst.", mand: true });
  });
  it("geeft het nieuwe bedrag en de punten door", () => {
    expect(mis({ code: "price_changed", newTotalCents: 5, prices: { "7431:7434": 5 } })).toMatchObject({ totaalCents: 5, prijzen: { "7431:7434": 5 } });
    expect(mis({ code: "points_changed", newTotalCents: 5 })).toMatchObject({ punten: 0, totaalCents: 5 });
    expect(mis({ code: "points_changed", newTotalCents: 5, usePoints: 100 }).punten).toBe(100);
  });
  it("gaat alleen naar een betaalscherm op deze site", () => {
    expect(betaaladres("/bestelling/12?key=x")).toBe("/bestelling/12?key=x");
    for (const a of ["https://elders.nl/bestelling/1?key=x", "//elders.nl", "/bestelling", "", undefined]) expect(betaaladres(a)).toBeUndefined();
    expect(mis({ code: "already_placed", redirect: "/bestelling/12?key=x" }).bestelling).toBe("/bestelling/12?key=x");
  });
});

describe("regels op het betaalscherm", () => {
  it("houdt de naam uit de bestelling als het product niet (meer) bekend is, met een eigen sleutel per regel", () => {
    const uit = bestelregels([], [{ name: "A", qty: 2, totalCents: 5000 }, { name: "B", qty: 1, totalCents: 100 }]);
    expect(uit[0]).toMatchObject({ name: "A", variant: "", image: null, priceCents: 2500, totaalCents: 5000 });
    expect(new Set(uit.map((r) => `${r.productId}:${r.variationId}`)).size).toBe(2);
  });
});
