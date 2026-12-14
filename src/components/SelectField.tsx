"use client";
import type { ReactNode } from "react";
import { ChevronIcon } from "./Icons";

/** Dropdown op basis van een echte select: op de telefoon opent de vertrouwde keuzelijst van het toestel. */
export function SelectField<T extends string>({
  id,
  label,
  value,
  onChange,
  options,
  placeholderShown = false,
  aside,
  display,
}: {
  id: string;
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; disabled?: boolean }[];
  /** true zolang de eerste, uitnodigende regel ("Kies een maat") nog geselecteerd is: de tekst is dan gedempt. */
  placeholderShown?: boolean;
  /** Kleine hulp rechts van het label, bijvoorbeeld de maathulp. */
  aside?: ReactNode;
  /**
   * Eigen weergave van de gekozen waarde in het gesloten veld, voor tekst die op een smal scherm niet op één
   * regel past: de delen breken dan naar een tweede regel. De lijst zelf blijft de echte select.
   */
  display?: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-lg font-semibold">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative mt-2">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className={`h-14 w-full appearance-none rounded-xl border border-edge bg-paper pl-4 pr-11 text-base transition-[border-color,box-shadow] duration-150 hover:border-field [&>option:enabled]:text-ink ${display ? "text-transparent [&>option:disabled]:text-muted" : placeholderShown ? "text-muted" : ""}`}>
          {options.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </option>
          ))}
        </select>
        {display && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-4 right-11 flex flex-wrap content-center items-baseline gap-x-2 overflow-hidden leading-tight">
            {display}
          </span>
        )}
        <ChevronIcon className="pointer-events-none absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2" />
      </div>
    </div>
  );
}
