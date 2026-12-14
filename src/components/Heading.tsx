// Eén onderdeel voor elke kop (h1, h2, h3) op de site. Op een telefoon neemt een kop nooit meer dan twee regels in:
// is hij langer, dan wordt de letter precies zo veel kleiner dat hij past. Op een breder scherm verandert er niets.
// De maat zelf (text-3xl enzovoort) geef je gewoon mee via className. Uitleg van de berekening: lib/heading-fit.ts.
//
// Let op bij een kop in een rij (flex): geef hem "min-w-0 flex-1", anders heeft hij geen eigen breedte om op te passen.
import type { CSSProperties, ReactNode } from "react";
import { twoLineEm } from "@/lib/heading-fit";

const textOf = (node: ReactNode): string => (typeof node === "string" || typeof node === "number" ? String(node) : Array.isArray(node) ? node.map(textOf).join("") : "");

export function Heading({
  as: Tag = "h2",
  id,
  className = "",
  lines,
  children,
}: {
  as?: "h1" | "h2" | "h3";
  id?: string;
  className?: string;
  /** Vaste regels in plaats van doorlopende tekst, bijvoorbeeld het merk boven de productnaam. */
  lines?: readonly string[];
  /** Alleen tekst (en eventueel ingevoegde waarden): de lengte bepaalt hoe ver de kop op een telefoon verkleint. */
  children?: ReactNode;
}) {
  const em = twoLineEm(lines ?? textOf(children));
  return (
    <Tag id={id} className={`fit ${className}`} style={{ "--fit-em": em } as CSSProperties}>
      <span className="fit-text">
        {lines
          ? lines.map((line) => (
              <span key={line} className="block">
                {line}{" "}
              </span>
            ))
          : children}
      </span>
    </Tag>
  );
}
