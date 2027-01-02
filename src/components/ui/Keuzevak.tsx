import type { ReactNode } from "react";
import { CheckIcon } from "../Icons";

/** Blauw vinkje op de hoek rechtsboven: 28 groot, 12 erbuiten. */
export const Hoekvinkje = () => (
  <span aria-hidden="true" className="absolute -right-3 -top-3 z-1 hidden size-7 place-items-center rounded-full border-2 border-paper bg-selected text-white peer-checked:grid">
    <CheckIcon className="size-4" />
  </span>
);

/**
 * Een keuze als vak. Eronder zit een gewone radio: pijltjestoetsen, schermlezer en formulier werken vanzelf.
 * Zet vakken bij elkaar in een Keuzerij met dezelfde naam.
 */
export function Keuzevak({ groep, waarde, gekozen, onKies, naam, className = "", children }: { groep: string; waarde: string; gekozen: boolean; onKies: (waarde: string) => void; /** Wat een schermlezer zegt als de inhoud alleen een foto is. */ naam?: string; className?: string; children: ReactNode }) {
  return (
    <label className={`keuzevak ${className}`}>
      <input type="radio" name={groep} value={waarde} checked={gekozen} onChange={() => onKies(waarde)} aria-label={naam} className="peer sr-only" />
      {children}
      <Hoekvinkje />
    </label>
  );
}

/** De groep met zijn naam erboven. */
export function Keuzerij({ naam, toon, className = "", children }: { naam: string; /** Wat er staat als dat meer is dan de naam, zoals "Kleur: Wit". */ toon?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="letter-knop pb-2">{toon ?? naam}</legend>
      <div className={className}>{children}</div>
    </fieldset>
  );
}
