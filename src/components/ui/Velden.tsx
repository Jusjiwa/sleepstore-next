// Invulvelden uit Paper. De naam staat altijd boven het veld. Onder een veld staat alleen iets als er iets fout is.
import type { ComponentProps, ReactNode } from "react";
import { CheckIcon, ChevronIcon, FoutIcon } from "../Icons";

export interface VeldBasis {
  id: string;
  label: string;
  /** Zegt wat je moet doen: "Vul je achternaam in." */
  fout?: string;
  /** Ingevuld en goedgekeurd: groene rand met een vinkje op de hoek. */
  goed?: boolean;
  /** Rechts op de regel van de naam, bijvoorbeeld de link Maathulp. */
  hulp?: ReactNode;
  /** Klein en grijs achter de naam: "niet verplicht". */
  bij?: ReactNode;
}

/** Wat elk veld nodig heeft voor een schermlezer: gekoppeld aan zijn foutregel. */
export const veldAria = ({ id, fout }: Pick<VeldBasis, "id" | "fout">) => ({ id, "aria-invalid": fout ? true : undefined, "aria-describedby": fout ? `${id}-fout` : undefined });

export function VeldOmslag({ id, label, bij, fout, goed, hulp, children }: VeldBasis & { children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-4">
        <label htmlFor={id} className="letter-knop">
          {label}
          {bij && <span className="letter-klein text-muted"> {bij}</span>}
        </label>
        {hulp}
      </div>
      <div className="relative">
        {children}
        {goed && !fout && (
          <span aria-hidden="true" className="absolute -right-2.5 -top-2.5 grid size-7 place-items-center rounded-full border-2 border-paper bg-bottle text-white">
            <CheckIcon className="size-4" strokeWidth={2.25} />
          </span>
        )}
      </div>
      {fout && (
        <p id={`${id}-fout`} role="alert" className="letter-klein flex gap-2 font-bold text-accent">
          <FoutIcon className="size-5" />
          {fout}
        </p>
      )}
    </div>
  );
}

export function TekstVeld({ id, label, bij, fout, goed, hulp, ...rest }: VeldBasis & Omit<ComponentProps<"input">, "id" | "className">) {
  return (
    <VeldOmslag id={id} label={label} bij={bij} fout={fout} goed={goed} hulp={hulp}>
      <input type="text" spellCheck={rest.type === "email" || rest.inputMode === "numeric" ? false : undefined} {...rest} {...veldAria({ id, fout })} data-goed={goed || undefined} className="veld" />
    </VeldOmslag>
  );
}

/** Keuzelijst op een echte select: op de telefoon opent de vertrouwde lijst van het toestel. */
export function KeuzeVeld({ id, label, fout, goed, hulp, opties, leeg, defaultValue, ...rest }: VeldBasis & { opties: { waarde: string; naam: string; uit?: boolean }[]; /** Eerste, niet te kiezen regel: "Kies je maat". */ leeg?: string } & Omit<ComponentProps<"select">, "id" | "className" | "children">) {
  return (
    <VeldOmslag id={id} label={label} fout={fout} goed={goed} hulp={hulp}>
      <select
        {...rest}
        // Zonder beginwaarde zou de browser zelf de eerste maat kiezen in plaats van "Kies je maat" te tonen.
        defaultValue={rest.value === undefined ? (defaultValue ?? (leeg ? "" : undefined)) : undefined}
        {...veldAria({ id, fout })} data-goed={goed || undefined} className="veld h-14! cursor-pointer appearance-none truncate pr-11!">
        {leeg && (
          <option value="" disabled>
            {leeg}
          </option>
        )}
        {opties.map((o) => (
          <option key={o.waarde} value={o.waarde} disabled={o.uit}>
            {o.naam}
          </option>
        ))}
      </select>
      <ChevronIcon className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2" />
    </VeldOmslag>
  );
}
