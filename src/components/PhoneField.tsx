"use client";
// Telefoonveld met landcode: Suriname (+597) staat vooraf ingevuld, met de vlag ervoor. Wie een nummer uit een ander
// land heeft kiest dat uit de lijst. De klant typt alleen zijn eigen nummer; het formulier krijgt het volledige
// nummer met landcode ("+597 8123456").
//
// De keuzelijst is een gewone <select>: op een telefoon opent die de vertrouwde lijst van het toestel zelf. De
// vlaggen komen uit het pakket country-flag-icons (echte vlaggen als SVG; emoji-vlaggen tonen op Windows niet).
import { useState, type ComponentType, type InputHTMLAttributes } from "react";
import { AW, BE, BR, CW, GF, GY, NL, SR, US } from "country-flag-icons/react/3x2";
import { inputClass } from "./Field";
import { ChevronIcon } from "./Icons";

type Flag = ComponentType<{ className?: string; title?: string }>;
/** Suriname eerst, daarna de landen waar klanten en familie het vaakst een nummer hebben. */
export const DIAL_CODES: { code: string; name: string; Flag: Flag }[] = [
  { code: "+597", name: "Suriname", Flag: SR },
  { code: "+31", name: "Nederland", Flag: NL },
  { code: "+592", name: "Guyana", Flag: GY },
  { code: "+594", name: "Frans-Guyana", Flag: GF },
  { code: "+55", name: "Brazilië", Flag: BR },
  { code: "+599", name: "Curaçao", Flag: CW },
  { code: "+297", name: "Aruba", Flag: AW },
  { code: "+32", name: "België", Flag: BE },
  { code: "+1", name: "Verenigde Staten", Flag: US },
];
const DEFAULT_CODE = DIAL_CODES[0].code;

/**
 * Het volledige nummer zoals het formulier het verstuurt. Typt of plakt iemand zelf een nummer met landcode ("+31 6…"
 * of "0031 6…"), dan geldt dat. Anders: de gekozen landcode plus het nummer, zonder de nul waarmee een nummer in
 * bijvoorbeeld Nederland begint. Leeg blijft leeg, zodat het formulier om een nummer kan vragen.
 */
export function fullPhone(code: string, local: string): string {
  const typed = local.trim();
  if (!typed) return "";
  if (typed.startsWith("+")) return typed;
  if (typed.startsWith("00")) return `+${typed.slice(2)}`;
  return `${code} ${typed.replace(/^0+/, "")}`;
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "className">;

/** onValue krijgt bij elke wijziging het volledige nummer met landcode. De overige props gaan naar het invoerveld (id, aria-*). */
export function PhoneField({ onValue, ...input }: InputProps & { onValue: (phone: string) => void }) {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [local, setLocal] = useState("");
  const current = DIAL_CODES.find((c) => c.code === code) ?? DIAL_CODES[0];
  const change = (nextCode: string, nextLocal: string) => {
    setCode(nextCode);
    setLocal(nextLocal);
    onValue(fullPhone(nextCode, nextLocal));
  };
  return (
    <div className="flex gap-2">
      <div className="relative shrink-0">
        {/* De lijst zelf is onzichtbaar over het vak gelegd: zichtbaar zijn de vlag, de landcode en het pijltje. */}
        <select aria-label="Land van je telefoonnummer" value={code} onChange={(e) => change(e.target.value, local)} className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-xl opacity-0">
          {DIAL_CODES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="pointer-events-none flex h-14 items-center gap-2 rounded-xl border border-field bg-paper pl-3 pr-2 text-lg tabular-nums [select:focus-visible+&]:outline-2 [select:focus-visible+&]:outline-offset-2 [select:focus-visible+&]:outline-ink">
          <current.Flag className="h-4 w-6 rounded-[2px] shadow-[0_0_0_1px_var(--color-line)]" />
          {current.code}
          <ChevronIcon className="h-4 w-4 text-muted" />
        </span>
      </div>
      <input {...input} type="tel" inputMode="tel" autoComplete="tel-national" value={local} onChange={(e) => change(code, e.target.value)} className={`${inputClass} min-w-0 flex-1`} />
    </div>
  );
}
