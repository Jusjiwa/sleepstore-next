// Alleen voor de server. Wat de winkel weet over de mand van de klant: prijzen van nu, staffelkorting, levertijd en de aanraders. Zuiver; de route
// /afrekenen/mand geeft het aan de browser. Getest in tests/mand.test.ts.
import { lineKey, type CartLine } from "@/lib/cart";
import { aanbevelingen, aanbevelingRegel, type Aanbeveling, type Mandproduct } from "@/lib/catalog/aanbevelingen";
import { staffel, type WinkelProduct } from "@/lib/catalog/winkel";
import { usdCentsToSrd } from "@/lib/money";
import type { CardProduct, Maatkeuze } from "./types";

export interface RegelInfo {
  cents: number;
  /** Staffelkorting die al in de prijs zit, per stuk van deze regel. */
  bespaarCents?: number;
  procent?: number;
  /** Te bestellen maar nog niet op voorraad. */
  nalevering?: true;
}
export type Aanrader = CardProduct & { van: number; naar: number };
export interface Mandinfo {
  ingelogd: boolean;
  /** Per regel (lineKey). Een product dat de winkel niet meer kent, staat er niet bij. */
  regels: Record<string, RegelInfo>;
  aanraders: Aanrader[];
}

/** "7431:7434,23160:0" uit het adres; rare stukken tellen niet mee. */
export const leesMand = (tekst: string): Mandproduct[] =>
  tekst
    .split(",")
    .slice(0, 30)
    .flatMap((t) => {
      const m = /^([1-9]\d{0,9}):(\d{1,10})$/.exec(t);
      return m ? [{ productId: Number(m[1]), variationId: Number(m[2]) }] : [];
    });

/** "180 × 200, King": zonder cm en zonder wat erbij zit, zoals het paneel "Kies je maat" het noemt. */
const keuzenaam = (v: Aanbeveling["varianten"][number]) => [v.keuzes.Maat.replace(/ cm$/, ""), ...v.noot.split(", ").filter((n) => n && !/^met /i.test(n))].join(", ");

function naarKaart(winkel: WinkelProduct[], a: Aanbeveling): Aanrader {
  const reco = `cart:${a.from}`;
  const merk = (r: CartLine | null): CartLine | null => r && { ...r, reco };
  const mandregel = merk(aanbevelingRegel(winkel, a));
  // "Kies je maat" kan alleen als de maat het enige is wat nog te kiezen valt; anders gaat het mandje naar het product.
  const alleenMaat = a.varianten.every((v) => Object.keys(v.keuzes).join() === "Maat");
  const maten = mandregel || !alleenMaat ? undefined : a.varianten.flatMap((v): Maatkeuze[] => {
    const regel = merk(aanbevelingRegel(winkel, a, v));
    return regel ? [{ naam: keuzenaam(v), regel }] : [];
  });
  return {
    slug: String(a.to), naam: a.naam, href: a.href, prijsUsdCents: a.prijsUsdCents, prijsSrd: usdCentsToSrd(a.prijsUsdCents), beeld: a.beeld,
    voorraad: "op-voorraad", kleuren: [], mandregel, maten, van: a.from, naar: a.to,
  };
}

export function mandinfo(winkel: WinkelProduct[], mand: Mandproduct[]): Omit<Mandinfo, "ingelogd"> {
  const regels: Mandinfo["regels"] = {};
  for (const m of mand) {
    for (const p of winkel) {
      const v = p.varianten.find((x) => x.productId === m.productId && x.variationId === m.variationId);
      if (!v) continue;
      const s = staffel(p).find((x) => x.variant === v);
      regels[lineKey(m)] = { cents: v.prijsUsdCents, ...(s?.bespaarUsdCents ? { bespaarCents: s.bespaarUsdCents, procent: s.procent } : {}), ...(v.voorraad === "nalevering" ? { nalevering: true as const } : {}) };
      break;
    }
  }
  return { regels, aanraders: aanbevelingen(winkel, mand).map((a) => naarKaart(winkel, a)) };
}
