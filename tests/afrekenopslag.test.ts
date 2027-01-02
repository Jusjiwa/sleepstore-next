// Wat afrekenen in de browser bewaart: één poging per mand over alle tabbladen, en na uitloggen niets meer.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BEGONNEN, bewaar, INVOER, lees, nieuwePoging, pogingVoor, wisAfrekenen } from "@/components/afrekenen/opslag";
import { nieuwId } from "@/lib/nieuw-id";

const opslag = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const dicht = { getItem: () => { throw new Error("dicht"); }, setItem: () => { throw new Error("dicht"); }, removeItem: () => { throw new Error("dicht"); } };
let lokaal = opslag();
let tabblad = opslag();
beforeEach(() => {
  vi.stubGlobal("localStorage", (lokaal = opslag()));
  vi.stubGlobal("sessionStorage", (tabblad = opslag()));
  nieuwePoging();
});
afterEach(() => vi.unstubAllGlobals());

const mand = (...qty: number[]) => qty.map((q, i) => ({ productId: i + 1, variationId: 0, qty: q }));

describe("checkoutId", () => {
  it("blijft gelijk voor dezelfde mand, in welke volgorde ook, en in een ander tabblad", () => {
    const id = pogingVoor(mand(1, 2));
    expect(pogingVoor([...mand(1, 2)].reverse())).toBe(id);
    vi.stubGlobal("sessionStorage", opslag());
    expect(pogingVoor(mand(1, 2))).toBe(id);
  });
  it("is nieuw zodra de mand verandert, en na een gelukte bestelling ook voor dezelfde mand", () => {
    const eerste = pogingVoor(mand(1));
    const tweede = pogingVoor(mand(2));
    wisAfrekenen();
    const derde = pogingVoor(mand(2));
    expect(new Set([eerste, tweede, derde]).size).toBe(3);
  });
  it("neemt na een bestelling in een ander tabblad nooit het oude id over", () => {
    const id = pogingVoor(mand(1));
    lokaal.m.clear(); // het andere tabblad was klaar
    expect(pogingVoor(mand(1))).not.toBe(id);
  });
  it("werkt ook als de opslag dicht staat of rommel bevat", () => {
    lokaal.m.set("ss_checkout_id_v1", "3f0c6a8e-6a1b-4d7e-9a2c-1b2c3d4e5f60");
    expect(pogingVoor(mand(1))).toMatch(/^[0-9a-f-]{36}$/);
    vi.stubGlobal("localStorage", dicht);
    vi.stubGlobal("sessionStorage", dicht);
    const id = pogingVoor(mand(3));
    expect(pogingVoor(mand(3))).toBe(id);
    nieuwePoging();
    expect(pogingVoor(mand(3))).not.toBe(id);
    expect(lees(INVOER)).toBeNull();
  });
});

it("uitloggen laat niets van het afrekenen achter", () => {
  bewaar(INVOER, "{}");
  bewaar(BEGONNEN, "1");
  pogingVoor(mand(1));
  wisAfrekenen();
  expect([...lokaal.m.keys(), ...tabblad.m.keys()]).toEqual([]);
});

it("maakt ook zonder crypto.randomUUID een geldig en steeds ander id", () => {
  vi.stubGlobal("crypto", { getRandomValues: <T extends Uint8Array>(b: T) => b.map(() => Math.random() * 256) as T });
  const ids = Array.from({ length: 50 }, nieuwId);
  for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(new Set(ids).size).toBe(50);
});
