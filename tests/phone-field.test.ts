import { describe, expect, it } from "vitest";
import { fullPhone } from "@/components/ui/TelefoonVeld";
import { customerSchema } from "@/lib/checkout-schema";
import { PHONE_MESSAGE, PHONE_MESSAGE_SR, phoneProblem } from "@/lib/phone";

describe("telefoonveld met landcode", () => {
  it("zet de gekozen landcode voor het nummer en laat een voorloopnul weg", () => {
    expect(fullPhone("+597", "8123456")).toBe("+597 8123456");
    expect(fullPhone("+597", " 812 3456 ")).toBe("+597 812 3456");
    expect(fullPhone("+31", "0612345678")).toBe("+31 612345678");
  });

  it("een zelf getypte landcode gaat voor de gekozen landcode", () => {
    expect(fullPhone("+597", "+31 6 12345678")).toBe("+31 6 12345678");
    expect(fullPhone("+597", "0031612345678")).toBe("+31612345678");
  });

  it("leeg blijft leeg, zodat het formulier om een nummer vraagt", () => {
    expect(fullPhone("+597", "   ")).toBe("");
    expect(customerSchema.shape.phone.safeParse(fullPhone("+597", "")).success).toBe(false);
  });

  it("het resultaat wordt door het afrekenformulier en het aanmeldformulier geaccepteerd", () => {
    for (const phone of [fullPhone("+597", "8123456"), fullPhone("+31", "0612345678"), fullPhone("+592", "6001234")]) {
      expect(customerSchema.shape.phone.safeParse(phone).success, phone).toBe(true);
    }
  });

  it("een Surinaams nummer heeft 6 cijfers (vast) of 7 (mobiel): korter of langer wordt geweigerd", () => {
    // De landcode telt niet mee. Voorheen keurde het veld "+597 123" goed, want dat zijn zes cijfers in totaal.
    for (const local of ["1", "123", "12345", "81234567", "812345678"]) {
      expect(phoneProblem(fullPhone("+597", local)), local).toBe(PHONE_MESSAGE_SR);
      expect(customerSchema.shape.phone.safeParse(fullPhone("+597", local)).success, local).toBe(false);
    }
    for (const local of ["421234", "42 12 34", "8123456", "812-3456", "08123456"]) {
      expect(phoneProblem(fullPhone("+597", local)), local).toBeNull();
      expect(customerSchema.shape.phone.safeParse(fullPhone("+597", local)).success, local).toBe(true);
    }
  });

  it("de andere landen uit de lijst hebben hun eigen lengte", () => {
    const ok: [string, string][] = [["+31", "0612345678"], ["+592", "6001234"], ["+594", "694123456"], ["+55", "11987654321"], ["+599", "95123456"], ["+297", "5601234"], ["+32", "470123456"], ["+1", "2025550123"]];
    for (const [code, local] of ok) expect(phoneProblem(fullPhone(code, local)), `${code} ${local}`).toBeNull();
    const short: [string, string][] = [["+31", "06123456"], ["+592", "600123"], ["+1", "202555012"], ["+297", "56012"]];
    for (const [code, local] of short) expect(phoneProblem(fullPhone(code, local)), `${code} ${local}`).toBe(PHONE_MESSAGE);
  });

  it("een zelf getypte landcode buiten de lijst: 8 tot 15 cijfers in totaal; letters en tekens worden geweigerd", () => {
    expect(phoneProblem("+44 20 7946 0958")).toBeNull();
    expect(phoneProblem("+44 123")).toBe(PHONE_MESSAGE);
    expect(phoneProblem("+597 81234ab")).toBe(PHONE_MESSAGE);
    expect(phoneProblem("")).toBe(PHONE_MESSAGE);
  });
});
