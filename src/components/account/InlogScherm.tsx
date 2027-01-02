"use client";
// Mijn account voor wie niet is ingelogd. Staat op het adres dat de klant vroeg; na het inloggen laadt dat adres opnieuw.
// Er gaat dus nergens een adres mee om naar terug te gaan, en niemand kan de klant ergens anders heen sturen.
import { useEffect } from "react";
import { InlogPagina } from "./Inloggen";
import { laadOpnieuw, onthoudIngelogd, stuurStap } from "./sessie";

export function InlogScherm({ landen, wa }: { landen?: string[]; wa?: boolean }) {
  useEffect(() => onthoudIngelogd(false), []);
  return <InlogPagina landen={landen} wa={wa} onStap={stuurStap} onKlaar={() => laadOpnieuw()} />;
}
