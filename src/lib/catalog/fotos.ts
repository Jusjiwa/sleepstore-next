// Foto's uit de mediabibliotheek van de winkel: welke we overslaan, geen dubbele, en op welk adres ze staan.
import type { Product } from "./types";

/**
 * Foto's met de merknaam van de leverancier in beeld (eigenaar: nooit tonen). Met het oog gecontroleerd op 2 januari 2027
 * in alle 311 productfoto's. Op bestandsnaam zonder map, maat en extensie, zodat een verhuizing of verkleining niets uitmaakt.
 */
export const OVERSLAAN: ReadonlySet<string> = new Set([
  "taupe-washed4", // Dekbedovertrek Stone Washed Taupe
  "taupe-washed5",
  "8720105609220_7_1920px", // Dekbedovertrek Washed Wit
  "8720105609282_7_1920px", // Dekbedovertrek Washed Blauw
  "8720105609312_7_1920px", // Dekbedovertrek Washed Groen
]);

/** "…/2026/09/taupe-washed4-2048x2048.webp" wordt "taupe-washed4": zonder map, WordPress maat, "-scaled" en extensie. */
export function bestandsnaam(src: string): string {
  const laatste = src.split(/[?#]/)[0].split("/").pop() ?? "";
  return laatste.replace(/\.[a-z0-9]+$/i, "").replace(/-\d+x\d+$/, "").replace(/-scaled$/, "");
}

const UPLOADS = "/wp-content/uploads/";
/** Het stuk van het adres dat bij een verhuizing gelijk blijft. Null als het geen foto uit de mediabibliotheek is. */
export function uploadPad(src: string): string | null {
  const i = src.indexOf(UPLOADS);
  return i < 0 ? null : src.slice(i + UPLOADS.length).split(/[?#]/)[0];
}

/** Zet een foto uit de mediabibliotheek op het ingestelde winkeladres. Zonder instelling, of bij een ander beeld: ongewijzigd. */
export function opWinkeladres(src: string, winkel: string): string {
  const pad = uploadPad(src);
  return pad && /^https:\/\/[^/\s]+/.test(winkel) ? `${winkel.replace(/\/+$/, "")}${UPLOADS}${pad}` : src;
}

/** Map en naam, zonder WordPress maat en extensie: een andere maat van dezelfde foto is geen nieuwe foto. */
const fotosleutel = (pad: string) => `${pad.split("/").slice(0, -1).join("/")}/${bestandsnaam(pad)}`;
/** Maakt van de gemeten foto's (src/data/foto-maten.json) de lijst met foto's die iemand heeft bekeken. */
export const gezieneFotos = (paden: string[]): ReadonlySet<string> => new Set(paden.map(fotosleutel));

/** Foto's uit de mediabibliotheek die niemand heeft bekeken: er kan het merk van de leverancier op staan. */
export function nieuweFotos(producten: Product[], gezien: ReadonlySet<string>): string[] {
  const alle = producten.flatMap((p) => [...p.images.map((i) => i.src), ...p.variations.map((v) => v.image), ...p.content.story.map((b) => b.image)]);
  const paden = alle.flatMap((src) => (src && !OVERSLAAN.has(bestandsnaam(src)) ? (uploadPad(src) ?? []) : []));
  return [...new Set(paden)].filter((pad) => !gezien.has(fotosleutel(pad)));
}

/**
 * Alle foto's in de volgorde van de winkel, zonder leveranciersmerk en zonder dubbele, op het ingestelde adres. Met alleenGezien
 * vallen foto's weg die nog niemand bekeek.
 */
export function metWinkelfotos(producten: Product[], winkel: string, alleenGezien?: ReadonlySet<string>): Product[] {
  const mag = (src: string) => {
    const pad = uploadPad(src);
    return !OVERSLAAN.has(bestandsnaam(src)) && (!alleenGezien || !pad || alleenGezien.has(fotosleutel(pad)));
  };
  const los = (src: string | null) => (src && mag(src) ? opWinkeladres(src, winkel) : null);
  return producten.map((p) => {
    const gezien = new Set<string>();
    const images = p.images.flatMap((i) => {
      const sleutel = uploadPad(i.src) ?? i.src;
      if (!mag(i.src) || gezien.has(sleutel)) return [];
      gezien.add(sleutel);
      return [{ ...i, src: opWinkeladres(i.src, winkel) }];
    });
    return {
      ...p,
      images,
      variations: p.variations.map((v) => ({ ...v, image: los(v.image) })),
      content: { ...p.content, story: p.content.story.map((b) => ({ ...b, image: los(b.image) })) },
    };
  });
}
