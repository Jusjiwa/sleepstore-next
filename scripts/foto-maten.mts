// Meet de productfoto's uit de momentopname en bewaart breedte en hoogte in src/data/foto-maten.json. De winkel API geeft
// geen afmetingen; zonder afmetingen verspringt de pagina tijdens het laden. Draaien na: npm run snapshot
//   node scripts/foto-maten.mts
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { uploadPad } from "../src/lib/catalog/fotos.ts";

const OUT = new URL("../src/data/foto-maten.json", import.meta.url);
const { products } = JSON.parse(readFileSync(new URL("../src/data/catalog-snapshot.json", import.meta.url), "utf8")) as {
  products: { images: { src: string }[]; variations: { image: string | null }[]; content: { story: { image: string | null }[] } }[];
};

const adressen = [
  ...new Set(products.flatMap((p) => [...p.images.map((i) => i.src), ...p.variations.map((v) => v.image), ...p.content.story.map((b) => b.image)]).filter((s): s is string => !!s && uploadPad(s) !== null)),
];
let vorige: Record<string, number[]> = {};
try {
  vorige = JSON.parse(readFileSync(OUT, "utf8"));
} catch {
  /* eerste keer */
}

const maten: Record<string, number[]> = {};
const fout: string[] = [];
let volgende = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (volgende < adressen.length) {
      const src = adressen[volgende++];
      const pad = uploadPad(src)!;
      if (vorige[pad]) {
        maten[pad] = vorige[pad];
        continue;
      }
      try {
        const res = await fetch(src, { signal: AbortSignal.timeout(60_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        // rotate(): de maat zoals hij getoond wordt, ook bij een foto die gedraaid is opgeslagen.
        const { info } = await sharp(Buffer.from(await res.arrayBuffer())).rotate().toBuffer({ resolveWithObject: true });
        maten[pad] = [info.width, info.height];
      } catch (e) {
        fout.push(`${pad}: ${e instanceof Error ? e.message : "onbekend"}`);
      }
    }
  }),
);
writeFileSync(OUT, `{\n${Object.keys(maten).sort().map((k) => ` ${JSON.stringify(k)}: ${JSON.stringify(maten[k])}`).join(",\n")}\n}\n`);
console.log(`${Object.keys(maten).length} foto's gemeten, ${fout.length} mislukt`);
for (const f of fout) console.log(`  ${f}`);
// Staat een foto in dit bestand, dan mag hij op de echte site (src/lib/catalog/source.ts). Bekijk ze dus voor je dit commit.
const nieuw = Object.keys(maten).filter((pad) => !vorige[pad]);
if (nieuw.length) console.log(`\nKIJK NAAR DEZE ${nieuw.length} NIEUWE FOTO'S. Staat het merk van de leverancier erop, zet de naam dan in OVERSLAAN (src/lib/catalog/fotos.ts):\n${adressen.filter((a) => nieuw.includes(uploadPad(a)!)).join("\n")}`);
if (fout.length) process.exitCode = 1;
