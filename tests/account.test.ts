// Van de antwoorden van SleepStore Core naar wat Mijn account laat zien.
import { describe, expect, it } from "vitest";
import { bedragTekst, bestelling, datum, klantVan, mutatie, puntenstand, puntenStraks, puntenTekst, staatVan, winkelcode } from "@/components/account/omzetten";
import { bouwWinkel } from "@/lib/catalog/winkel";
import type { PaymentProof } from "@/lib/payment";
import type { OrderDetail, OrderListItem } from "@/lib/server/account";
import type { PointsOverview } from "@/lib/server/modules";
import { product } from "./hulp/producten";

const NU = 1_798_761_600; // 1 januari 2027, 0:00 UTC
const DAG = 86_400;
const KOERS = { srdPerUsd: 39, eurPerUsd: 0.92 };
const winkel = bouwWinkel([product(20559, [[1, { Maat: "160 x 200 cm" }, 89]]), product(20584, [[3, { Maat: "240 x 220 cm" }, 89]])]);

const order = (extra: Partial<OrderListItem> = {}): OrderListItem => ({ id: 9, number: "12346", status: "on-hold", date: "2026-12-29T23:30:00-03:00", total: "89.00", currency: "USD", paid: false, source: "sleepstore_next", items: 1, hasInvoice: false, ...extra });
const detail = (extra: Partial<OrderDetail> = {}): OrderDetail => ({ ...order(), orderKey: "wc_order_x", shippingTotal: "10", fulfilment: "delivery", lines: [{ name: "Oude naam", qty: 1, total: "89", productId: 20584, variationId: 3 }], discount: "0", pointsUsed: 0, proofs: [], ...extra });
const punten = (history: Partial<PointsOverview["history"][number]>[] = []): PointsOverview => ({ total: 0, available: 0, pending: 0, nextAt: 0, expiresAt: 0, cost: 100, value: 5, usable: 0, coupons: [], history: history.map((h) => ({ type: "earned", points: 0, order: "", date: NU, availableAt: 0, ...h })) });
const proof = (status: PaymentProof["status"], mine = true, id = 7): PaymentProof => ({ id, at: "2026-12-30T10:00:00Z", status, mine, pdf: false });
const zet = (o = order(), d: OrderDetail | null = detail(), p: PointsOverview | null = punten()) => bestelling(o, d, { punten: p, winkel, koers: KOERS, betaalHref: "/api/account/betalen/9", nu: NU });

describe("stand van een bestelling", () => {
  it.each([
    ["pending", false, [], "open"],
    ["on-hold", false, [], "open"],
    ["on-hold", false, [proof("new")], "bewijs"],
    ["on-hold", false, [proof("ok")], "bewijs"],
    ["on-hold", false, [proof("rejected")], "open"],
    ["on-hold", false, [proof("rejected"), proof("new")], "bewijs"],
    ["processing", true, [proof("ok")], "betaald"],
    ["completed", true, [], "betaald"],
    ["cancelled", false, [], "vervallen"],
    ["failed", false, [], "vervallen"],
    ["refunded", false, [], "terugbetaald"],
  ] as const)("%s, betaald %s", (status, paid, proofs, staat) => {
    expect(staatVan({ status, paid }, { proofs: [...proofs] })).toBe(staat);
  });

  it("betalen kan alleen zolang er niets gestuurd is, en alleen een eigen bewijs is te bekijken", () => {
    expect(zet().betaalHref).toBe("/api/account/betalen/9");
    expect(zet(order(), detail({ proofs: [proof("new")] }))).toMatchObject({ staat: "bewijs", betaalHref: undefined, bewijsHref: "/api/account/bewijs/7" });
    expect(zet(order(), detail({ proofs: [proof("new", false)] })).bewijsHref).toBeUndefined();
    expect(zet(order(), detail({ proofs: [proof("rejected")] }))).toMatchObject({ staat: "open", bewijsHref: undefined });
  });

  it("de factuur staat er alleen bij een betaalde bestelling die er een heeft", () => {
    expect(zet(order({ status: "completed", paid: true, hasInvoice: true })).factuurHref).toBe("/api/account/factuur/9");
    expect(zet(order({ status: "completed", paid: true })).factuurHref).toBeUndefined();
    expect(zet(order({ hasInvoice: true })).factuurHref).toBeUndefined();
  });
});

describe("bedrag", () => {
  it("zonder veld de gewone koers, met bedragen die van toen, en zonder vastgelegde koers alleen dollars", () => {
    expect(zet().srd).toBeUndefined();
    expect(zet({ ...order(), amounts: { srd: 3400 } } as OrderListItem).srd).toBe(3400);
    expect(zet({ ...order(), amounts: null } as OrderListItem).srd).toBeNull();
  });
  it("een andere munt of een raar bedrag geeft geen bedrag", () => {
    expect(zet().totaalCents).toBe(8900);
    expect(zet(order({ currency: "EUR" })).totaalCents).toBeNull();
    expect(zet(order({ total: "abc" })).totaalCents).toBeNull();
  });
  it("zonder koers alleen dollars", () => {
    expect(bedragTekst(500, KOERS)).toBe("SRD 195");
    expect(bedragTekst(500, null)).toBe("$5");
  });
});

describe("producten", () => {
  it("neemt naam, keuze en foto van de winkel", () => {
    expect(zet().producten[0]).toMatchObject({ variant: "240 × 220 cm", aantal: 1 });
    expect(zet().producten[0].naam).not.toBe("Oude naam");
  });
  it("een keuze die er niet meer is houdt de naam van de bestelling", () => {
    const lines = [{ name: "Oude naam", qty: 2, total: "89", productId: 20584, variationId: 99 }, { name: "Weg", qty: 1, total: "5", productId: 1, variationId: 0 }];
    expect(zet(order(), detail({ lines })).producten.map((p) => [p.naam, p.variant, p.aantal])).toEqual([["Oude naam", undefined, 2], ["Weg", undefined, 1]]);
  });
  it("lukt het ophalen van de details niet, dan blijft de bestelling zelf staan", () => {
    expect(zet(order(), null)).toMatchObject({ nummer: "12346", producten: [], punten: 0, staat: "open" });
  });
});

describe("punten bij een bestelling", () => {
  it("onbetaald: hele dollars aan producten, zonder bezorgkosten", () => {
    expect(zet()).toMatchObject({ punten: 89, onderweg: true });
    expect(puntenStraks(order(), { lines: [{ name: "", qty: 1, total: "10.60", productId: 1, variationId: 0 }, { name: "", qty: 1, total: "10.60", productId: 1, variationId: 0 }] })).toBe(21);
  });
  it("onbetaald in de winkel of in de oude winkel: niets beloven", () => {
    expect(zet(order({ source: "kassa" })).punten).toBe(0);
    expect(zet(order({ source: "webshop" })).punten).toBe(0);
  });
  it("betaald: wat er geboekt is, met correcties", () => {
    const betaald = order({ status: "completed", paid: true });
    const boeking = (availableAt: number) => punten([{ points: 147, order: "12346", availableAt }, { type: "correction", points: -47, order: "12346" }, { points: 50, order: "1" }, { type: "spent", points: -100, order: "12346" }]);
    expect(zet(betaald, detail(), boeking(NU + DAG))).toMatchObject({ punten: 100, onderweg: true });
    expect(zet(betaald, detail(), boeking(NU - DAG))).toMatchObject({ punten: 100, onderweg: false });
  });
  it("vervallen, terugbetaald of sparen uit: geen punten", () => {
    expect(zet(order({ status: "cancelled" })).punten).toBe(0);
    expect(zet(order({ status: "refunded" })).punten).toBe(0);
    expect(zet(order(), detail(), null).punten).toBe(0);
  });
  it("gebruikte punten met de korting", () => {
    expect(zet(order(), detail({ pointsUsed: 100, discount: "5" })).gebruikt).toBe("100 punten gebruikt, SRD 195 korting");
    expect(zet().gebruikt).toBeUndefined();
  });
});

describe("saldo en geschiedenis", () => {
  it("onder nul is er niets te gebruiken en staat het tekort apart", () => {
    expect(puntenstand({ total: -11, available: 0, pending: 0 })).toEqual({ punten: 0, onderweg: 0, tekort: 11 });
    expect(puntenstand({ total: 247, available: 147, pending: 100 }, 89)).toEqual({ punten: 147, onderweg: 189, tekort: 0 });
  });
  it.each([
    [{ type: "earned", points: 147, order: "12345", availableAt: NU - DAG }, "Bestelling 12345", "147 punten erbij"],
    [{ type: "earned", points: 89, order: "12345", availableAt: NU + DAG }, "Bestelling 12345", "89 punten onderweg"],
    [{ type: "redeemed", points: -100 }, "Ingewisseld voor SRD 195 korting", "100 punten eraf"],
    [{ type: "spent", points: -200, order: "12345" }, "SRD 390 korting op bestelling 12345", "200 punten eraf"],
    [{ type: "returned", points: 200, order: "12345" }, "Bestelling 12345", "200 punten erbij"],
    [{ type: "correction", points: -1, order: "12345" }, "Bestelling 12345", "1 punt eraf"],
    [{ type: "expired", points: -40 }, "Punten vervallen", "40 punten eraf"],
    [{ type: "manual", points: 25 }, "Aangepast door SleepStore", "25 punten erbij"],
  ] as const)("%o", (h, titel, tekst) => {
    const p = punten([h]);
    expect(mutatie(p.history[0], p, KOERS, NU)).toMatchObject({ titel, punten: tekst });
  });
  it("een soort die we niet kennen komt niet in beeld", () => {
    const p = punten();
    expect(mutatie({ type: "iets" as "manual", points: 1, order: "", date: NU, availableAt: 0 }, p, KOERS, NU)).toBeNull();
  });
  it("punten met duizendtal en enkelvoud", () => {
    expect([1, 2, 1234].map(puntenTekst)).toEqual(["1 punt", "2 punten", "1.234 punten"]);
  });
});

describe("codes, datum en klant", () => {
  const code = { code: "SS-7K3M-Q9PD", amount: 5, used: false, expires: NU + 200 * DAG, status: "open" } as const;
  it("zet een code om", () => {
    expect(winkelcode(code, KOERS)).toEqual({ code: "SS-7K3M-Q9PD", korting: "SRD 195 ($5)", geldigTot: "19 juli 2027", staat: "open" });
    expect(winkelcode({ ...code, status: "used", used: true }, null)).toMatchObject({ korting: "$5", staat: "gebruikt" });
    expect(winkelcode({ ...code, status: "expired", expires: 0 }, KOERS)).toMatchObject({ geldigTot: undefined, staat: "verlopen" });
  });
  it("datum in Surinaamse tijd", () => {
    expect(datum(NU)).toBe("31 december 2026");
    expect(datum("2026-12-29T23:30:00-03:00")).toBe("29 december 2026");
  });
  it("alleen een bevestigd nummer heet bevestigd", () => {
    const me = { firstName: "Ana", lastName: "Bos", email: "", phone: "+597 000 0000", verifiedPhone: null };
    expect(klantVan(me)).toEqual({ voornaam: "Ana", achternaam: "Bos", telefoon: "+597 000 0000", bevestigd: false, email: "" });
    expect(klantVan({ ...me, verifiedPhone: "+597 000 0001" })).toMatchObject({ telefoon: "+597 000 0001", bevestigd: true });
  });
});
