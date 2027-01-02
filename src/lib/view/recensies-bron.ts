// Apart van recensies.ts, zodat de kaart in de browser niet alle recensies meekrijgt.
const KORT: Record<string, string> = { januari: "jan", februari: "feb", maart: "mrt", april: "apr", mei: "mei", juni: "jun", juli: "jul", augustus: "aug", september: "sep", oktober: "okt", november: "nov", december: "dec" };
/** "Facebook, december 2026" wordt op de smalle kaart "Facebook, dec 2026". */
export const korteBron = (bron: string) => bron.replace(/\b(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)\b/, (m) => KORT[m]);
