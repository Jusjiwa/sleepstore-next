// Meten van de aanbevelingen ("Past hier goed bij"): welke kaartjes gezien zijn en welke in de mand gingen. Alleen product
// ID's, nooit iets over de bezoeker. Het antwoord is altijd leeg en niets wacht erop.
import { RECO, type CartLine } from "./cart";

export interface RecoMelding {
  type: "shown" | "added";
  place: "cart" | "product" | "checkout";
  from: number;
  to: number;
}

/** "cart:101" op een mandregel wordt { place: "cart", from: 101, to: het product zelf }. */
export function recoVan(l: Pick<CartLine, "productId" | "reco">): RecoMelding | null {
  if (!l.reco || !RECO.test(l.reco)) return null;
  const [place, from] = l.reco.split(":");
  return { type: "added", place: place as RecoMelding["place"], from: Number(from), to: l.productId };
}

export function meldReco(events: RecoMelding[]) {
  if (events.length === 0) return;
  try {
    navigator.sendBeacon?.("/api/reco-log", new Blob([JSON.stringify({ events: events.slice(0, 20) })], { type: "application/json" }));
  } catch {
    /* meten mag nooit iets tegenhouden */
  }
}

const SLEUTEL = "ss_reco_getoond_v1";
/** Meldt elk kaartje hooguit één keer per bezoek als getoond. */
export function meldGetoond(place: RecoMelding["place"], paren: { from: number; to: number }[]) {
  try {
    const gezien = new Set<string>(JSON.parse(sessionStorage.getItem(SLEUTEL) ?? "[]"));
    const nieuw = paren.filter((p) => !gezien.has(`${place}:${p.from}:${p.to}`));
    if (nieuw.length === 0) return;
    for (const p of nieuw) gezien.add(`${place}:${p.from}:${p.to}`);
    sessionStorage.setItem(SLEUTEL, JSON.stringify([...gezien]));
    meldReco(nieuw.map(({ from, to }) => ({ type: "shown", place, from, to })));
  } catch {
    /* zonder opslag kunnen we niet zien wat al gemeld is: dan liever niets */
  }
}
