"use client";
import { useEffect, useRef } from "react";

/** Zet de focus op het eerste veld met een fout zodra er nieuwe fouten zijn. Zet de ref op het formulier. */
export function useFoutFocus(fout: object) {
  const formulier = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formulier.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fout]);
  return formulier;
}
