// Maathulp: van de ingevulde matrasbreedte naar de maat die daarvoor bedoeld is.

export interface SizeFit<T> {
  value: T;
  /** Smalste en breedste matras (cm) waarvoor deze maat geschikt is. */
  fitsCm: readonly [number, number];
}

/**
 * De maat waarvan het bereik de opgegeven matrasbreedte bevat. Null als geen enkele maat past: dan raden we
 * liever niets aan dan iets wat niet past (een hoeslaken dat te klein of veel te groot is).
 */
export function sizeForWidth<T, S extends SizeFit<T>>(widthCm: number, sizes: readonly S[]): S | null {
  if (!Number.isFinite(widthCm)) return null;
  return sizes.find((s) => widthCm >= s.fitsCm[0] && widthCm <= s.fitsCm[1]) ?? null;
}

export interface SizeRow {
  /** De waarde van de maat zoals WooCommerce hem kent. */
  value: string;
  title: string;
  fitsCm: readonly [number, number];
  lines: string[];
}

/** Speling van een hoeslaken: de matras mag hooguit zo veel smaller zijn, en door het elastiek iets breder (eigenaar, 16 november 2026). */
const SHEET_FIT = { looseCm: 5, stretchCm: 2 };
/** Dekbed of overtrek: bij welke matrasbreedte we welke breedte aanraden (eigenaar, 16 november 2026; 140 cm is voor een eenpersoonsbed). */
const DUVET_FITS: Record<number, readonly [number, number]> = { 140: [70, 119], 200: [120, 169], 240: [170, 220] };

/**
 * Maathulp uit de maten zelf. `sheet`: hoeslaken of lakenset, de maat is de maat van de matras ("160/180 × 200" past
 * op beide breedtes). `duvet`: dekbed of overtrek, de maat is breder dan de matras. Een maat die we niet herkennen
 * laten we weg; blijft er minder dan twee over, dan is er geen maathulp.
 */
export function sizeRows(kind: "sheet" | "duvet", values: { value: string; main: string; note: string }[]): SizeRow[] {
  const rows = values.flatMap(({ value, main, note }): SizeRow[] => {
    const m = /^(\d+)(?:\/(\d+))?\s*×/.exec(main);
    if (!m) return [];
    const a = Number(m[1]);
    const b = Number(m[2] ?? m[1]);
    if (kind === "sheet") {
      const fitsCm = [a - SHEET_FIT.looseCm, b + SHEET_FIT.stretchCm] as const;
      return [{ value, title: main, fitsCm, lines: [`Voor een matras van ${a === b ? `${a - SHEET_FIT.looseCm} tot ${a}` : `${a} tot ${b}`} cm breed`, ...(note ? [note] : [])] }];
    }
    const fitsCm = DUVET_FITS[a];
    if (!fitsCm) return [];
    return [{ value, title: main, fitsCm, lines: [fitsCm[0] >= 170 ? "Voor een matras vanaf 180 cm breed" : `Voor een matras tot ${fitsCm[1] < 120 ? 100 : 160} cm breed`, ...(note ? [note] : [])] }];
  });
  return rows.length > 1 ? rows : [];
}
