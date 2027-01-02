"use client";
// De pagina Punten na het laden: houdt saldo, codes en geschiedenis bij als de klant inwisselt.
import { useCallback, useRef, useState } from "react";
import { wisselIn } from "@/app/(prive)/account/acties";
import { CodesKaart, GeschiedenisKaart, PuntenKaart, type PuntenKaartProps, type PuntenMutatie, type Winkelcode } from "./Punten";
import { nieuwId } from "@/lib/nieuw-id";
import { laadOpnieuw } from "./sessie";

export function PuntenDeel({ stand, codes: beginCodes, regels: beginRegels }: { stand: Omit<PuntenKaartProps, "onInwissel" | "onKlaar">; codes: Winkelcode[]; regels: PuntenMutatie[] }) {
  const [punten, setPunten] = useState(stand.punten);
  const [codes, setCodes] = useState(beginCodes);
  const [regels, setRegels] = useState(beginRegels);
  const [nieuw, setNieuw] = useState<string>();
  /** Blijft staan tot het gelukt is: viel de verbinding weg na het inwisselen, dan komt dezelfde code terug. */
  const sleutel = useRef<string>(null);
  const wissel = async () => {
    sleutel.current ??= nieuwId();
    const r = await wisselIn(sleutel.current);
    if (!r.ok) {
      if (r.code === "ssc_session") laadOpnieuw();
      return r.message;
    }
    sleutel.current = null;
    setPunten(r.punten);
    setCodes((c) => [r.code, ...c.filter((x) => x.code !== r.code.code)]);
    setRegels((x) => (r.regel ? [r.regel, ...x] : x));
    return null;
  };
  const laatste = codes[0]?.code;
  const naarCode = useCallback(() => setNieuw(laatste), [laatste]);
  return (
    <>
      <PuntenKaart {...stand} punten={punten} gebruikt={stand.gebruikt || codes.length > 0} onInwissel={wissel} onKlaar={naarCode} />
      <CodesKaart codes={codes} nieuw={nieuw} />
      <GeschiedenisKaart regels={regels} />
    </>
  );
}
