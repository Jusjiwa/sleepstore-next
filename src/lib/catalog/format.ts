// Weergave van WooCommerce attributen in gewone taal. Geen server-only: ook de bestelkeuze in de browser gebruikt dit.

/** Volgorde van de keuzes op de productpagina. Onbekende attributen komen erachter. */
const ORDER = ["Kleur", "Maat", "Aantal", "Waarde"];
export const attributeOrder = (names: string[]) => [...names].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);

/** "160×200 cm (+ 2 kussenslopen) – Queen" wordt { main: "160 × 200 cm", note: "Queen, met 2 kussenslopen" }. */
export function optionLabel(value: string): { main: string; note: string } {
  let v = value.trim();
  const notes: string[] = [];
  // De momentopname schrijft het streepje al als komma: "…, Queen".
  const name = /(?:\s+[–-]|,)\s+([A-Za-z][\w ]*)$/.exec(v);
  if (name) {
    notes.push(name[1].trim());
    v = v.slice(0, name.index);
  }
  const extra = /\s*\(\+\s*([^)]+)\)/.exec(v);
  if (extra) {
    notes.push(`met ${extra[1].trim()}`);
    v = v.replace(extra[0], "");
  }
  const paren = /\s*\(([^)]+)\)/.exec(v);
  if (paren) {
    notes.push(paren[1].trim());
    v = v.replace(paren[0], "");
  }
  v = v.replace(/(\d)\s*[x×]\s*(\d)/g, "$1 × $2").replace(/\s+/g, " ").trim();
  const note = notes.join(", ");
  return { main: v, note: note ? note[0].toUpperCase() + note.slice(1) : "" };
}

/** Eén regel voor in de winkelmand: "160/180 × 200 cm, Wit". */
export const variantText = (attributes: Record<string, string>) =>
  attributeOrder(Object.keys(attributes))
    .map((k) => optionLabel(attributes[k]).main)
    .join(", ");

/**
 * Vaste volgorde van varianten: eerst op maat (kleinste eerst), dan op prijs. De eerste die op voorraad is wordt de
 * standaardkeuze op de productpagina: de kleinste maat, of bij "Aantal" één stuk in plaats van vier.
 */
export function sortVariations<T extends { attributes: Record<string, string>; priceCents: number }>(variations: T[]): T[] {
  const size = (v: T) => {
    const m = /(\d+)(?:\/\d+)?\s*[x×]\s*(\d+)/.exec(v.attributes.Maat ?? "");
    return m ? Number(m[1]) * 1000 + Number(m[2]) : 0;
  };
  return variations.sort((a, b) => size(a) - size(b) || a.priceCents - b.priceCents);
}
