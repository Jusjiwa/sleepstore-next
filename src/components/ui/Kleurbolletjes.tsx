import type { Kleur } from "@/lib/view/types";

/** Streep door een uitverkochte kleur: wit met inkt erop, zodat hij op elke kleur te zien is. */
export const Streep = ({ maat }: { maat: number }) => (
  <svg aria-hidden="true" viewBox={`0 0 ${maat} ${maat}`} className="absolute inset-0 size-full">
    <path d={`M${maat * 0.15} ${maat * 0.85} ${maat * 0.85} ${maat * 0.15}`} className="stroke-paper" strokeWidth="4.5" />
    <path d={`M${maat * 0.15} ${maat * 0.85} ${maat * 0.85} ${maat * 0.15}`} className="stroke-ink" strokeWidth="1.5" />
  </svg>
);

const TELEFOON = 4;
const DESKTOP = 5;

/**
 * Kleine kleurbolletjes op een kaart: 20 breed met 8 ertussen. Passen ze niet, dan staan er vier (op desktop vijf) en
 * daarachter hoeveel er nog zijn. Eén extra past altijd, dus "+1" komt niet voor.
 */
export function Kleurbolletjes({ kleuren }: { kleuren: Kleur[] }) {
  const n = kleuren.length;
  if (n === 0) return null;
  const teVeel = { telefoon: n > TELEFOON + 1, desktop: n > DESKTOP + 1 };
  const weg = (i: number) => `${teVeel.telefoon && i >= TELEFOON ? "max-md:hidden" : ""} ${teVeel.desktop && i >= DESKTOP ? "md:hidden" : ""}`;
  return (
    <ul className="flex h-5 items-center gap-2" aria-label="Kleuren">
      {kleuren.map((k, i) => (
        <li key={k.naam} className={`relative size-5 shrink-0 overflow-hidden rounded-full inset-ring inset-ring-dot-edge ${weg(i)}`} style={{ backgroundColor: k.hex }}>
          <span className="sr-only">
            {k.naam}
            {k.uitverkocht ? ", uitverkocht" : ""}
          </span>
          {k.uitverkocht && <Streep maat={20} />}
        </li>
      ))}
      {teVeel.telefoon && <li className="letter-klein text-muted md:hidden">+{n - TELEFOON}</li>}
      {teVeel.desktop && <li className="letter-klein text-muted max-md:hidden">+{n - DESKTOP}</li>}
    </ul>
  );
}
