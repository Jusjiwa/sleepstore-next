"use client";
// Telefoonnummer met landcode. De keuzelijst is een gewone <select>: op een telefoon opent die de vertrouwde lijst van het toestel
// zelf. De vlaggen komen uit country-flag-icons (echte vlaggen als SVG; emoji-vlaggen tonen op Windows niet).
import { AW, BE, BR, CW, GF, GY, NL, SR, US } from "country-flag-icons/react/3x2";
import { useState, type ComponentType } from "react";
import { ChevronIcon } from "../Icons";
import { VeldOmslag, veldAria, type VeldBasis } from "./Velden";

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

export function TelefoonVeld({
  id,
  label = "Telefoonnummer",
  fout,
  goed,
  name,
  beginNummer = "",
  beginCode,
  onWaarde,
}: Omit<VeldBasis, "label"> & {
  label?: string;
  name?: string;
  /** Nummer zonder landcode waarmee het veld begint. */
  beginNummer?: string;
  /** Landcode waarmee het veld begint, zoals "+31". Standaard Suriname. */
  beginCode?: string;
  /** Krijgt bij elke wijziging het hele nummer met landcode, of een lege tekst. */
  onWaarde?: (nummer: string) => void;
}) {
  const [code, setCode] = useState((DIAL_CODES.find((c) => c.code === beginCode) ?? DIAL_CODES[0]).code);
  const [nummer, setNummer] = useState(beginNummer);
  const land = DIAL_CODES.find((c) => c.code === code) ?? DIAL_CODES[0];
  const wijzig = (c: string, n: string) => {
    setCode(c);
    setNummer(n);
    onWaarde?.(fullPhone(c, n));
  };
  return (
    <VeldOmslag id={id} label={label} fout={fout} goed={goed}>
      <div className="flex gap-2">
        {/* De echte lijst ligt onzichtbaar over het vak: zichtbaar zijn vlag, code en pijl. */}
        <div className="veld relative flex w-auto! shrink-0 items-center gap-2 pl-3! pr-2! tabular-nums">
          <select aria-label="Land van je telefoonnummer" value={code} onChange={(e) => wijzig(e.target.value, nummer)} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0">
            {DIAL_CODES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.code})
              </option>
            ))}
          </select>
          <land.Flag className="h-4 w-6" />
          <span aria-hidden="true">{land.code}</span>
          <ChevronIcon className="size-4 text-muted" />
        </div>
        <input
          {...veldAria({ id, fout })}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={nummer}
          onChange={(e) => wijzig(code, e.target.value)}
          data-goed={goed || undefined}
          className="veld min-w-0 flex-1"
        />
        {name && <input type="hidden" name={name} value={fullPhone(code, nummer)} />}
      </div>
    </VeldOmslag>
  );
}
