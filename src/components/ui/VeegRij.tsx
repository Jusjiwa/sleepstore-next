"use client";
import { useRef, type ReactNode } from "react";
import { useSleepRij } from "./useSleepRij";

/** Gewone lijst die op een smal scherm zijwaarts schuift, zoals "Andere klanten bekijken ook": met een muis is hij ook te slepen. */
export function VeegRij({ className, children }: { className: string; children: ReactNode }) {
  const rij = useRef<HTMLUListElement>(null);
  const { handvatten } = useSleepRij(rij);
  return (
    <ul ref={rij} {...handvatten} className={className}>
      {children}
    </ul>
  );
}
