import type { ReactNode } from "react";
import { CheckIcon } from "../Icons";
import { RecensieScore } from "./RecensieScore";
import { UspStil } from "./UspStil";

const USPS: ReactNode[] = [
  <>
    Beddengoed voor de <b>tropen</b>
  </>,
  <>
    <b>Dutch Caribbean Bedding</b> partner
  </>,
  <>
    Voor <b>thuis én zakelijk</b> gebruik
  </>,
];
const vet = "text-muted [&_b]:font-semibold [&_b]:text-ink";

/** Desktop: een regel onder de hero. Past hij niet naast de recensies, dan komen de drie punten eronder. */
export function UspRij() {
  return (
    <div className="inhoud flex flex-wrap items-center justify-between gap-x-5.5 gap-y-2 pt-3 max-md:hidden">
      <RecensieScore plek="regel" />
      <ul className={`flex flex-wrap gap-x-5.5 text-knop font-medium ${vet}`}>
        {USPS.map((usp, i) => (
          <li key={i} className="flex items-center gap-1.5">
            <CheckIcon className="size-4.5 text-bottle" />
            <span>{usp}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Telefoon: balk van 36 onder de kop. Elke regel staat 3,3 seconde stil en vervaagt dan naar de volgende (globals.css, usp-rol). Een tik zet hem stil en weer aan. */
export function UspRegel() {
  return (
    <aside aria-label="Voordelen" className="usp-regel relative h-9 overflow-hidden md:hidden">
      <UspStil />
      <ul className="usp-rol grid h-full">
        {[<RecensieScore key="score" plek="telefoonregel" />, ...USPS].map((usp, i) => (
          // Een negatieve vertraging: elke regel begint alvast op zijn eigen plek in de ronde van vier.
          <li key={i} style={{ animationDelay: i ? `calc(var(--duration-usp) * ${(i - 4) / 4})` : undefined }} className="col-start-1 row-start-1 grid h-9 place-items-center">
            {i === 0 ? (
              usp
            ) : (
              <p className={`letter-klein flex items-center gap-1.5 whitespace-nowrap ${vet}`}>
                <CheckIcon className="size-3.5 text-bottle" />
                <span>{usp}</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </aside>
  );
}
