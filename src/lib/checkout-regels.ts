// De rekenregels van afrekenen die ook in de browser draaien. Los van checkout-schema.ts, want dat haalt zod mee (32 kB gezipt):
// een client-onderdeel neemt van daar alleen types, en waarden altijd van hier. Bewaakt door npm run test:bouw.

/**
 * De regels voor spaarpunten zoals we ze uitleggen. Wat een klant echt heeft en kan gebruiken komt altijd van de winkel (PointsOffer);
 * daar staan dezelfde getallen in de module punten van SleepStore Core.
 */
export const PUNTEN = { kosten: 100, waardeCents: 500, wachtDagen: 14 } as const;
/** Een punt per hele dollar aan producten. */
export const spaarpunten = (cents: number): number => Math.floor(Math.max(0, cents) / 100);

/** Wat de klant aan spaarpunten kan gebruiken. cost punten zijn value dollar waard. */
export interface PointsOffer {
  usable: number;
  cost: number;
  value: number;
}
/** Hoogste aantal punten bij dit bedrag aan producten (zonder bezorgen). De korting blijft altijd onder dat bedrag. 0: keuze niet tonen. */
export const maxPoints = (o: PointsOffer, goodsCents: number) =>
  o.cost > 0 && o.value > 0 ? Math.max(0, Math.min(Math.floor(o.usable / o.cost), Math.floor((goodsCents - 1) / (o.value * 100)))) * o.cost : 0;
export const pointsDiscountCents = (o: PointsOffer, points: number) => Math.round((points / o.cost) * o.value * 100);

/** Moet alles in de mand nog binnenkomen, dan is er op zaterdag niets te bezorgen. Eén regel voor het scherm en de server. */
export const alleenOphalen = (nalevering: boolean[]) => nalevering.length > 0 && nalevering.every(Boolean);
export const PREORDER_OPHALEN = "Een pre-order bezorgen we niet: je haalt hem op in de winkel zodra hij binnen is.";
