"use client";
import { useRef, type ReactNode } from "react";
import { useSleepRij } from "./useSleepRij";

/** Gewone lijst die op een smal scherm zijwaarts schuift, zoals "Andere klanten bekijken ook": met een muis is hij ook te slepen. */
export function VeegRij({ className, label, children }: { className: string; /** Naam van de rij, nodig als er geen links in staan: Tab stopt dan op de rij zelf. */ label?: string; children: ReactNode }) {
  const rij = useRef<HTMLUListElement>(null);
  const { handvatten } = useSleepRij(rij);
  return (
    <ul ref={rij} {...handvatten} aria-label={label} className={className}>
      {children}
    </ul>
  );
}
