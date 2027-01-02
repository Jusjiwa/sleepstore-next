// Van de antwoorden van SleepStore Core naar wat Mijn account laat zien. Alleen rekenregels, alleen voor de server.
// Getest in tests/account.test.ts.
import { SITE } from "@/config/site";
import { spaarpunten } from "@/lib/checkout-schema";
import { keuzeTekst, type WinkelProduct } from "@/lib/catalog/winkel";
import { dollars, formatSrd, parseUsdToCents, srdGetal, usdCentsToSrd, type Rates } from "@/lib/money";
import type { Me, OrderDetail, OrderListItem } from "@/lib/server/account";
import type { PointsBalance, PointsCoupon, PointsOverview } from "@/lib/server/modules";
import type { AccountBestelling } from "./Bestellingen";
import type { Klant } from "./Gegevens";
import type { PuntenMutatie, Winkelcode } from "./Punten";

// Vaste tijdzone: de winkel werkt op Surinaamse tijd.
const dag = new Intl.DateTimeFormat("nl-NL", { timeZone: "America/Paramaribo", day: "numeric", month: "long", year: "numeric" });
/** "29 december 2026", van een ISO tijdstip of van seconden. */
export const datum = (t: string | number) => dag.format(typeof t === "number" ? t * 1000 : new Date(t));

export const puntenTekst = (n: number) => `${srdGetal(n)} ${n === 1 ? "punt" : "punten"}`;
/** "SRD 195". Zonder koers van de winkel alleen dollars: nooit een geraden bedrag. */
export const bedragTekst = (cents: number, koers: Rates | null) => (koers ? formatSrd(usdCentsToSrd(cents, koers)) : dollars(cents));

type Betaalbewijzen = Pick<OrderDetail, "proofs">;

export function staatVan(o: Pick<OrderListItem, "status" | "paid">, { proofs = [] }: Betaalbewijzen = {}): AccountBestelling["staat"] {
  if (o.status === "refunded") return "terugbetaald";
  if (o.status === "cancelled" || o.status === "failed") return "vervallen";
  if (o.paid) return "betaald";
  return proofs.some((p) => p.status !== "rejected") ? "bewijs" : "open";
}

/** Nog niet betaalde bestelling op de site: één punt per hele dollar aan producten, net als op het betaalscherm. */
export function puntenStraks(o: Pick<OrderListItem, "source">, detail: Pick<OrderDetail, "lines"> | null): number {
  if (o.source !== SITE.orderSource || !detail) return 0;
  return spaarpunten(detail.lines.reduce((som, l) => som + (parseUsdToCents(l.total) ?? 0), 0));
}

/** Wat er voor een betaalde bestelling geboekt is, met correcties. */
function geboekt(nummer: string, historie: PointsOverview["history"], nu: number) {
  const regels = historie.filter((h) => h.order === nummer && (h.type === "earned" || h.type === "correction"));
  return { punten: Math.max(0, regels.reduce((som, h) => som + h.points, 0)), onderweg: regels.some((h) => h.availableAt > nu) };
}

/** Naam, keuze en foto zoals de winkel ze nu heeft. Een keuze die er niet meer is houdt de naam van de bestelling. */
function product(l: OrderDetail["lines"][number], winkel: WinkelProduct[]): AccountBestelling["producten"][number] {
  const alle = winkel.flatMap((p) => p.varianten.filter((v) => v.productId === l.productId).map((v) => ({ p, v })));
  const zelfde = alle.find(({ v }) => v.variationId === l.variationId);
  const { p, v } = zelfde ?? alle[0] ?? {};
  const foto = (p?.kleuren.find((k) => k.naam === v?.kleur)?.beeld ?? p?.beeld)?.src ?? null;
  return zelfde ? { naam: zelfde.p.naam, variant: keuzeTekst(zelfde.v) || undefined, aantal: l.qty, foto } : { naam: l.name, aantal: l.qty, foto };
}

export function bestelling(o: OrderListItem, detail: OrderDetail | null, { punten, winkel, koers, betaalHref, terughaalHref = null, nu }: { punten: PointsOverview | null; winkel: WinkelProduct[]; koers: Rates | null; betaalHref: string | null; /** Betaalscherm van een vervallen bestelling; telt alleen als de winkel zegt dat terughalen nog kan. */ terughaalHref?: string | null; /** Seconden. */ nu: number }): AccountBestelling {
  const staat = staatVan(o, detail ?? {});
  const wacht = staat === "open" || staat === "bewijs";
  const bij = !punten ? null : wacht ? { punten: puntenStraks(o, detail), onderweg: true } : staat === "betaald" ? geboekt(o.number, punten.history, nu) : null;
  const eigen = detail?.proofs?.filter((p) => p.mine && p.status !== "rejected").at(-1);
  const korting = detail?.pointsUsed ? parseUsdToCents(detail.discount) : null;
  const totaalCents = o.currency === "USD" ? parseUsdToCents(o.total) : null;
  // De korting in de koers van deze bestelling. Is die niet vastgelegd, dan alleen dollars. Een oudere winkel zegt er niets over.
  const kortingTekst = (cents: number) => (o.amounts === undefined ? bedragTekst(cents, koers) : o.amounts && totaalCents ? formatSrd(Math.round((cents * o.amounts.srd) / totaalCents)) : dollars(cents));
  return {
    nummer: o.number,
    datum: o.date ? datum(o.date) : "",
    bron: o.source === "kassa" ? "winkel" : "online",
    staat,
    producten: detail?.lines.map((l) => product(l, winkel)) ?? [],
    totaalCents,
    // Zonder veld (een oudere winkel) de koers van nu, met null geen SRD bedrag: dan weten we het bedrag van toen niet.
    srd: o.amounts === undefined ? undefined : (o.amounts?.srd ?? null),
    punten: bij?.punten ?? 0,
    onderweg: bij?.onderweg,
    gebruikt: detail?.pointsUsed ? `${puntenTekst(detail.pointsUsed)} gebruikt${korting ? `, ${kortingTekst(korting)} korting` : ""}` : undefined,
    betaalHref: (staat === "open" && betaalHref) || undefined,
    terughaalHref: (staat === "vervallen" && o.restore?.can && terughaalHref) || undefined,
    bewijsHref: staat === "bewijs" && eigen ? `/api/account/bewijs/${eigen.id}` : undefined,
    factuurHref: o.hasInvoice && staat === "betaald" ? `/api/account/factuur/${o.id}` : undefined,
  };
}

export const winkelcode = (c: PointsCoupon, koers: Rates | null): Winkelcode => {
  const cents = Math.round(c.amount * 100);
  return { code: c.code, korting: `${bedragTekst(cents, koers)}${koers ? ` (${dollars(cents)})` : ""}`, geldigTot: c.expires ? datum(c.expires) : undefined, staat: c.status === "used" ? "gebruikt" : c.status === "expired" ? "verlopen" : "open" };
};

/** Wat de kaart "Je punten" laat zien. straks: punten van bestellingen waarvan de betaling nog niet binnen is. */
export const puntenstand = (p: Pick<PointsBalance, "available" | "pending"> & Pick<PointsOverview, "deficit">, straks = 0) => ({
  punten: Math.max(0, p.available),
  onderweg: Math.max(0, p.pending) + straks,
  tekort: p.deficit ?? 0,
});

/** Eén regel in de geschiedenis. Onbekende soorten geven niets: liever geen regel dan een verkeerde. */
export function mutatie(h: PointsOverview["history"][number], p: Pick<PointsBalance, "cost" | "value">, koers: Rates | null, nu: number): PuntenMutatie | null {
  const aantal = puntenTekst(Math.abs(h.points));
  const korting = bedragTekst(Math.round((Math.abs(h.points) / p.cost) * p.value * 100), koers);
  const richting = h.points < 0 ? `${aantal} eraf` : `${aantal} erbij`;
  const nummer = h.order ? `Bestelling ${h.order}` : "Bestelling";
  const op = datum(h.date);
  switch (h.type) {
    case "earned":
      return { titel: nummer, regel: `${op}. Je betaling is binnen.`, punten: h.availableAt > nu ? `${aantal} onderweg` : richting };
    case "redeemed":
      return { titel: `Ingewisseld voor ${korting} korting`, regel: op, punten: richting };
    case "spent":
      return { titel: `${korting} korting op bestelling ${h.order}`, regel: op, punten: richting };
    case "correction":
    case "returned":
      return { titel: nummer, regel: `${op}. ${h.type === "returned" ? "Je punten zijn terug." : "Aangepast."}`, punten: richting };
    case "expired":
      return { titel: "Punten vervallen", regel: op, punten: richting };
    case "manual":
      return { titel: "Aangepast door SleepStore", regel: op, punten: richting };
    default:
      return null;
  }
}

export const klantVan = (me: Pick<Me, "firstName" | "lastName" | "email" | "phone" | "verifiedPhone">): Klant => ({
  voornaam: me.firstName,
  achternaam: me.lastName,
  telefoon: me.verifiedPhone ?? me.phone,
  bevestigd: !!me.verifiedPhone,
  email: me.email,
});
