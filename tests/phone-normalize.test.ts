import { describe, expect, it } from "vitest";
import { normalizePhone, phoneProblem } from "@/lib/phone";
import shared from "../wordpress-plugin/sleepstore-core/tests/phone-cases.json";

describe("telefoonnummers op één schrijfwijze (zelfde lijst als de plugin)", () => {
  it.each(shared.cases)("$in", (c) => {
    expect(normalizePhone(c.in)).toEqual(c.digits === null ? null : { digits: c.digits, whatsapp: c.whatsapp });
  });
  it("het formulier accepteert een landcode die dubbel is ingevuld", () => {
    expect(phoneProblem("+597 5978123456")).toBeNull();
  });
});
