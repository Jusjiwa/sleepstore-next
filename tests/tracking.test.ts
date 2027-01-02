import { describe, expect, it } from "vitest";
import { isGaId, isPixelId, trackingAllowed } from "@/lib/flags";
import { magMeten, magOpnemen } from "@/lib/meten";
import { sizeRows, sizeForWidth } from "@/lib/size-match";

describe("meten staat alleen op productie aan", () => {
  it("nooit in de demo", () => {
    expect(trackingAllowed({ VERCEL_ENV: "production", NODE_ENV: "production" })).toBe(false);
    expect(trackingAllowed({ DEMO_MODE: "true", VERCEL_ENV: "production", NODE_ENV: "production" })).toBe(false);
  });
  it("nooit op een Vercel preview of in ontwikkeling, ook niet buiten de demo", () => {
    expect(trackingAllowed({ DEMO_MODE: "false", VERCEL_ENV: "preview", NODE_ENV: "production" })).toBe(false);
    expect(trackingAllowed({ DEMO_MODE: "false", VERCEL_ENV: "development", NODE_ENV: "development" })).toBe(false);
    expect(trackingAllowed({ DEMO_MODE: "false", NODE_ENV: "development" })).toBe(false);
  });
  it("wel op productie buiten de demo", () => {
    expect(trackingAllowed({ DEMO_MODE: "false", VERCEL_ENV: "production", NODE_ENV: "production" })).toBe(true);
    expect(trackingAllowed({ DEMO_MODE: "false", NODE_ENV: "production" })).toBe(true);
  });
  it("herkent geldige ID's", () => {
    expect(isPixelId("123456789012345")).toBe(true);
    expect(isPixelId("abc")).toBe(false);
    expect(isGaId("G-ABC123XYZ")).toBe(true);
    expect(isGaId("UA-1")).toBe(false);
  });
});

describe("maathulp", () => {
  const val = (main: string) => ({ value: main, main, note: "" });
  it("hoeslaken: de maat is de matrasmaat, met 5 cm speling en 2 cm rek", () => {
    const rows = sizeRows("sheet", [val("160 × 200 cm"), val("180 × 200 cm")]);
    expect(sizeForWidth(158, rows)?.value).toBe("160 × 200 cm");
    expect(sizeForWidth(182, rows)?.value).toBe("180 × 200 cm");
    expect(sizeForWidth(170, rows)).toBeNull();
  });
  it("hoeslaken met dubbele breedte past op beide", () => {
    const rows = sizeRows("sheet", [val("80/100 × 200 cm"), val("160/180 × 200 cm")]);
    expect(sizeForWidth(170, rows)?.value).toBe("160/180 × 200 cm");
  });
  it("dekbed: 200 breed tot een matras van 160, 240 breed vanaf 180", () => {
    const rows = sizeRows("duvet", [val("200 × 220 cm"), val("240 × 220 cm")]);
    expect(sizeForWidth(160, rows)?.value).toBe("200 × 220 cm");
    expect(sizeForWidth(180, rows)?.value).toBe("240 × 220 cm");
  });
  it("geen maathulp bij één maat of onbekende maten", () => {
    expect(sizeRows("sheet", [val("160 × 200 cm")])).toEqual([]);
    expect(sizeRows("duvet", [val("150 × 200 cm"), val("XL")])).toEqual([]);
  });
});

describe("geen adres met een sleutel naar een meetdienst", () => {
  it("meet de winkel, ook met campagnecodes", () => {
    for (const [pad, vraag] of [["/", ""], ["/product/x", "?kleur=wit&maat=160-180x200"], ["/", "?utm_source=meta&utm_campaign=x&fbclid=abc&gclid=1"], ["/zoeken", "?q=kussen"], ["/afrekenen", ""]]) expect(magMeten(pad, vraag), pad + vraag).toBe(true);
  });
  it("nooit een pagina van de klant, en nooit een sleutel of contactgegeven in het adres", () => {
    for (const pad of ["/account", "/account/bestellingen/1", "/bestelling/1", "/betalen/1", "/betalen"]) expect(magMeten(pad, ""), pad).toBe(false);
    for (const v of ["?key=wc_order_x", "?KEY=x", "?utm_source=a&code=b", "?token=x", "?login=x&key=y", "?email=x", "?billing_phone=1"]) expect(magMeten("/", v), v).toBe(false);
    expect(magMeten("/betalenmaar", "")).toBe(true);
  });
  it("Hotjar neemt afrekenen nooit op, de winkel wel", () => {
    for (const pad of ["/", "/product/x", "/afrekenentest"]) expect(magOpnemen(pad, ""), pad).toBe(true);
    for (const pad of ["/afrekenen", "/afrekenen/mand", "/account", "/betalen/1"]) expect(magOpnemen(pad, ""), pad).toBe(false);
    expect(magOpnemen("/", "?key=wc_order_x")).toBe(false);
  });
});
