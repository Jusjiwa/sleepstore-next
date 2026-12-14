// Koppen op een telefoon: nooit meer dan twee regels (regel van de eigenaar, 17 november 2026).
//
// Hoe het werkt: van elke kop rekenen we uit hoe breed de breedste regel is (in em) als de tekst zo gunstig
// mogelijk over twee regels wordt verdeeld. De stylesheet maakt de letter op een telefoon precies zo veel kleiner
// dat die regel in de beschikbare breedte past: font-size = min(gewone maat, breedte / em). Past de kop al op twee
// regels, dan verandert er niets. Zie components/Heading.tsx en de regels .fit en .fit-text in globals.css.
//
// De breedtes hieronder zijn die van het titelfont (Tenor Sans, inclusief de letterafstand van 0,005 em), gemeten
// in de browser. Verandert het titelfont, meet ze dan opnieuw.
const GLYPH_EM: Record<string, number> = {
  " ": 0.355,
  A: 0.737, B: 0.666, C: 0.764, D: 0.77, E: 0.607, F: 0.607, G: 0.822, H: 0.846, I: 0.416, J: 0.527, K: 0.729, L: 0.607, M: 1.031,
  N: 0.855, O: 0.87, P: 0.618, Q: 0.899, R: 0.723, S: 0.63, T: 0.672, U: 0.725, V: 0.702, W: 1.061, X: 0.724, Y: 0.644, Z: 0.671,
  a: 0.545, b: 0.609, c: 0.549, d: 0.609, e: 0.579, f: 0.368, g: 0.607, h: 0.574, i: 0.313, j: 0.296, k: 0.541, l: 0.29, m: 0.864,
  n: 0.586, o: 0.623, p: 0.609, q: 0.609, r: 0.387, s: 0.485, t: 0.38, u: 0.586, v: 0.515, w: 0.751, x: 0.536, y: 0.509, z: 0.495,
  "0": 0.602, "1": 0.324, "2": 0.549, "3": 0.579, "4": 0.552, "5": 0.569, "6": 0.59, "7": 0.536, "8": 0.59, "9": 0.59,
  ".": 0.273, ",": 0.259, ":": 0.233, ";": 0.233, "!": 0.353, "?": 0.524, "'": 0.165, "’": 0.2, '"': 0.35, "-": 0.372, "–": 0.933,
  "(": 0.305, ")": 0.305, "/": 0.521, "&": 0.711, "%": 0.747, $: 0.63, "€": 0.602, "×": 0.621, "™": 0.903, "®": 0.867, "+": 0.893,
  é: 0.579, ë: 0.579, è: 0.579, ï: 0.313, ö: 0.623, ó: 0.623, ü: 0.586, à: 0.545, á: 0.545,
};
/** Onbekend teken: ruim gerekend (zo breed als een hoofdletter), zodat de kop eerder te klein dan te groot uitvalt. */
const UNKNOWN_EM = 0.9;

/** Breedte van één regel tekst in em. */
export const textEm = (text: string) => [...text].reduce((sum, char) => sum + (GLYPH_EM[char] ?? UNKNOWN_EM), 0);

/**
 * De breedte (em) die nodig is om de kop op hooguit twee regels te zetten.
 * Een tekst: de gunstigste verdeling van de woorden over twee regels. Een lijst: vaste regels (bijvoorbeeld merk en
 * productnaam); de eerste twee moeten elk op één regel passen.
 */
export function twoLineEm(heading: string | readonly string[]): number {
  if (typeof heading !== "string") return Math.max(...heading.map((line) => textEm(line.trim())), 0);
  const words = heading.trim().split(/\s+/);
  let best = textEm(words.join(" "));
  for (let split = 1; split < words.length; split++) {
    best = Math.min(best, Math.max(textEm(words.slice(0, split).join(" ")), textEm(words.slice(split).join(" "))));
  }
  return best;
}
