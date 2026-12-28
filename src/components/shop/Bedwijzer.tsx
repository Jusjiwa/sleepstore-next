// Bedwijzer: een opgemaakt bed dat in lagen uit elkaar is getrokken. Elke laag is een link naar de categorie; wie een
// laag of een naam aanwijst ziet beide oplichten. Eigen tekening in SVG, berekend uit een paar maten: geen foto, geen
// bibliotheek en geen JavaScript in de browser. Op een telefoon staan de namen als genummerde lijst onder de tekening.
import type { CSSProperties } from "react";
import Link from "next/link";
import type { CategorySlug } from "@/config/structure";

// Schuine projectie (isometrisch): x loopt naar rechtsonder, y naar linksonder, z omhoog.
const K = 1.3;
const OX = 288;
const OY = 322;
const px = (x: number, y: number) => OX + (x - y) * 0.866 * K;
const py = (x: number, y: number, z: number) => OY + (x + y) * 0.5 * K - z;
const pt = (x: number, y: number, z: number) => `${px(x, y).toFixed(1)},${py(x, y, z).toFixed(1)}`;

interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
  z: number;
  h: number;
}
/** Drie zichtbare vlakken van een blok: bovenkant, voorkant links en voorkant rechts. */
function faces({ x, y, w, d, z, h }: Box) {
  const top = [pt(x, y, z + h), pt(x + w, y, z + h), pt(x + w, y + d, z + h), pt(x, y + d, z + h)].join(" ");
  const left = [pt(x, y + d, z + h), pt(x + w, y + d, z + h), pt(x + w, y + d, z), pt(x, y + d, z)].join(" ");
  const right = [pt(x + w, y, z + h), pt(x + w, y + d, z + h), pt(x + w, y + d, z), pt(x + w, y, z)].join(" ");
  return [top, left, right];
}

const W = 200;
const L = 220;
const slab = (z: number, h: number, inset = 0): Box[] => [{ x: inset, y: inset, w: W - inset * 2, d: L - inset * 2, z, h }];
const pillows = (z: number, h: number): Box[] => [
  { x: 16, y: 10, w: 78, d: 52, z, h },
  { x: 106, y: 10, w: 78, d: 52, z, h },
];

interface Layer {
  slug: CategorySlug;
  label: string;
  boxes: Box[];
}
// Van boven naar beneden, zoals je het bed opmaakt.
const LAYERS: Layer[] = [
  { slug: "kussenslopen", label: "Kussenslopen", boxes: pillows(300, 4) },
  { slug: "hoofdkussens", label: "Hoofdkussens", boxes: pillows(252, 14) },
  { slug: "dekbedovertrekken", label: "Dekbedovertrekken", boxes: slab(206, 5) },
  { slug: "dekbedden", label: "Dekbedden", boxes: slab(158, 16, 3) },
  { slug: "lakensets", label: "Lakensets", boxes: slab(130, 4) },
  { slug: "hoeslakens", label: "Hoeslakens", boxes: slab(90, 6) },
  { slug: "oplegmatrassen", label: "Oplegmatrassen", boxes: slab(46, 14, 2) },
];
const MATTRESS = slab(0, 28)[0];

const LABEL_X = 640;

export function Bedwijzer() {
  return (
    <div className="relative">
      {/* Op een telefoon is de tekening breder dan het vak: de namen rechts vallen weg en staan eronder als lijst. */}
      <div className="overflow-hidden">
        <svg viewBox="0 0 1000 640" role="img" aria-label="Een opgemaakt bed in lagen: kussenslopen, hoofdkussens, dekbedovertrek, dekbed, lakenset, hoeslaken en oplegmatras" className="block h-auto w-[185%] max-w-none sm:w-full" strokeLinejoin="round" strokeLinecap="round">
          {/* De matras zelf verkopen we niet: gestippeld, als ondergrond. */}
          {faces(MATTRESS).map((f) => (
            <polygon key={f} points={f} className="fill-paper/40 stroke-field" strokeWidth="1.5" strokeDasharray="2 6" />
          ))}
          {[...LAYERS].reverse().map((layer) => {
            const i = LAYERS.indexOf(layer);
            const last = layer.boxes[layer.boxes.length - 1];
            // Het lijntje naar de naam vertrekt bij de rechterhoek van de laag.
            const ax = px(last.x + last.w, last.y);
            const ay = py(last.x + last.w, last.y, last.z + last.h / 2);
            return (
              <a key={layer.slug} href={`/${layer.slug}`} aria-label={layer.label} className="group/laag outline-none">
                {/* --i: plaats in de stapel van onderaf, voor de volgorde waarin de lagen op hun plek zakken. */}
                <g className="bed-layer" style={{ "--i": LAYERS.length - 1 - i } as CSSProperties}>
                  {layer.boxes.flatMap((b) =>
                    faces(b).map((f, n) => (
                      <polygon key={f} points={f} strokeWidth="1.75" className={`stroke-ink transition-colors duration-150 group-hover/laag:fill-action group-focus-visible/laag:fill-action ${n === 0 ? "fill-paper" : "fill-sand-deep"}`} />
                    )),
                  )}
                </g>
                <g className="max-sm:hidden">
                  <line x1={ax + 6} y1={ay} x2={LABEL_X - 14} y2={ay} className="stroke-field" strokeWidth="1.25" />
                  <text x={LABEL_X} y={ay + 7} className="fill-ink font-sans text-[22px] group-hover/laag:font-bold group-hover/laag:underline group-focus-visible/laag:font-bold group-focus-visible/laag:underline">
                    {layer.label}
                  </text>
                  {/* Groter tikvlak rond de naam. */}
                  <rect x={LABEL_X - 10} y={ay - 18} width={370} height={36} fill="transparent" />
                </g>
                <g className="sm:hidden">
                  <circle cx={ax - 4} cy={ay} r="15" className="fill-ink" />
                  <text x={ax - 4} y={ay + 6} textAnchor="middle" className="fill-paper font-sans text-[17px] font-bold">
                    {i + 1}
                  </text>
                </g>
              </a>
            );
          })}
        </svg>
      </div>
      <ol className="mt-5 grid grid-cols-2 gap-x-4 sm:hidden">
        {LAYERS.map((layer, i) => (
          <li key={layer.slug}>
            <Link href={`/${layer.slug}`} className="flex min-h-11 items-center gap-2.5">
              <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-bold text-paper">{i + 1}</span>
              <span className="underline underline-offset-4">{layer.label}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
