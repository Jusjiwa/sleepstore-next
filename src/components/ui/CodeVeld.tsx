"use client";
// Zes vakjes voor een code. Het is één echt invoerveld dat onzichtbaar over de vakjes ligt: plakken, de code uit het
// bericht overnemen, teruglopen en schermlezers werken daardoor gewoon.
import { FoutIcon } from "../Icons";
import { veldAria } from "./Velden";

const LENGTE = 6;

export function CodeVeld({ id, label = "Code", waarde, onWaarde, fout, eerst = false, autoFocus = false }: { id: string; label?: string; waarde: string; onWaarde: (code: string) => void; fout?: string; /** Alleen één veld op het scherm mag de code uit het bericht overnemen. */ eerst?: boolean; autoFocus?: boolean }) {
  /** Na een fout staat de oude code er nog (Paper). Alle vakjes zijn dan vol: wat de klant typt komt ervoor in de plaats. */
  const lees = (veld: HTMLInputElement) => {
    const cijfers = veld.value.replace(/\D/g, "");
    const erbij = cijfers.length - waarde.length;
    if (!fout || waarde.length < LENGTE || erbij <= 0) return cijfers.slice(0, LENGTE);
    const tot = veld.selectionStart ?? cijfers.length;
    return cijfers.slice(Math.max(0, tot - erbij), tot).slice(0, LENGTE);
  };
  const actief = Math.min(waarde.length, LENGTE - 1);
  return (
    <div className="grid gap-2">
      <label htmlFor={id} className="letter-knop">
        {label}
      </label>
      <div className="group relative grid grid-cols-6 gap-2">
        <input
          {...veldAria({ id, fout })}
          type="text"
          inputMode="numeric"
          autoComplete={eerst ? "one-time-code" : "off"}
          autoFocus={autoFocus}
          spellCheck={false}
          value={waarde}
          onChange={(e) => onWaarde(lees(e.target))}
          className="absolute inset-0 z-1 size-full cursor-text opacity-0"
        />
        {Array.from({ length: LENGTE }, (_, i) => (
          <span key={i} aria-hidden="true" data-fout={!!fout || undefined} className={`veld grid place-items-center px-0! tabular-nums ${i === actief ? "group-focus-within:shadow-[inset_0_0_0_2px_var(--color-ink)]!" : ""}`}>
            {waarde[i]}
          </span>
        ))}
      </div>
      {fout && (
        <p id={`${id}-fout`} role="alert" className="letter-klein flex gap-2 font-bold text-accent">
          <FoutIcon className="size-5 shrink-0" />
          {fout}
        </p>
      )}
    </div>
  );
}
