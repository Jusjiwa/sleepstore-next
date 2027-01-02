"use client";
// Zet de koers van de winkel klaar voor elke client component, op de server (die heeft daar een eigen kopie van lib/money.ts) en in de
// browser. Hoort om alles heen te staan in components/layout/Kader.tsx: een ouder rendert altijd vóór zijn kinderen.
import type { ReactNode } from "react";
import { setRates, type Rates } from "@/lib/money";

export function Koers({ koers, children }: { koers: Rates; children: ReactNode }) {
  setRates(koers);
  return children;
}
