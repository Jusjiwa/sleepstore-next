"use client";
// Mijn account voor wie niet is ingelogd. Staat op het adres dat de klant vroeg; na het inloggen laadt dat adres opnieuw.
// Er gaat dus nergens een adres mee om naar terug te gaan, en niemand kan de klant ergens anders heen sturen.
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { InlogPagina } from "./Inloggen";
import { laadOpnieuw, onthoudIngelogd, stuurStap } from "./sessie";

/** Wat de server het laatst zei over de bezoeker van dit tabblad. */
let binnen = false;
const kijkers = new Set<() => void>();
const kijk = (k: () => void) => {
  kijkers.add(k);
  return () => void kijkers.delete(k);
};

/** Het inlogscherm staat vooraf klaar en wacht nergens op. Herkent de server een klant, dan gaat het weg: zie Sessiestand. */
export function InlogScherm({ landen, wa, className = "", children }: { landen?: string[]; wa?: boolean; className?: string; children?: ReactNode }) {
  if (useSyncExternalStore(kijk, () => binnen, () => false)) return null;
  return (
    <div className={`inlogscherm ${className}`}>
      {children}
      <InlogPagina landen={landen} wa={wa} onStap={stuurStap} onKlaar={() => laadOpnieuw()} />
    </div>
  );
}

/** Het antwoord van de server. data-sessie geldt meteen, ook als het script er nog niet is: zie Accountpagina in delen.tsx. */
export function Sessiestand({ ingelogd }: { ingelogd: boolean }) {
  useEffect(() => {
    onthoudIngelogd(ingelogd);
    binnen = ingelogd;
    kijkers.forEach((k) => k());
  }, [ingelogd]);
  return <div hidden data-sessie={ingelogd ? "ja" : "nee"} />;
}
