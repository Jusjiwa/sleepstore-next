"use client";
// Telefoonnummer met landcode. De landen en de regels voor het hele nummer zijn die van het bestaande PhoneField.
import { useState } from "react";
import { ChevronIcon } from "../Icons";
import { DIAL_CODES, fullPhone } from "../PhoneField";
import { VeldOmslag, veldAria, type VeldBasis } from "./Velden";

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
