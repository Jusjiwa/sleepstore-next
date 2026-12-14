// Formulierveld met label, hint en foutmelding. Gedeeld door de checkout en de aanmeldpopup.
import type { ReactNode } from "react";

export const inputClass = "h-14 w-full rounded-xl border border-field bg-paper px-4 text-lg transition-[border-color,box-shadow] duration-150 placeholder:text-muted/70 aria-[invalid=true]:border-accent aria-[invalid=true]:border-2 data-[valid=true]:border-ok data-[valid=true]:border-2";

export function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-bold">
        {label}
      </label>
      {/* field-box: een goedgekeurd veld (data-valid) krijgt hier een groen vinkje op de hoek, zie globals.css. */}
      <div className="field-box relative">{children}</div>
      {hint && !error && <p className="mt-1 text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1 font-bold text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
