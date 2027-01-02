"use client";
import { useEffect, useEffectEvent, useState, type ComponentType, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GEEN_VERBINDING } from "@/lib/verzoek";

const OPNIEUW = [1000, 2000]; // ms voor de tweede en de derde poging
const MELD_LADEN = 400; // ms voordat een schermlezer hoort dat het even duurt
const MELD_FOUT = 6000; // ms dat de melding blijft staan

/** Bovenop het venster dat nu open is: wat daaronder ligt is dan voor niemand te bereiken. */
function Bovenop({ children }: { children: ReactNode }) {
  const [plek] = useState(() => Array.from(document.querySelectorAll("dialog[open]")).at(-1) ?? document.body);
  return createPortal(children, plek);
}

/**
 * Een venster dat pas laadt als het nodig is, zoals next/dynamic, maar zonder Suspense: React houdt wat zo binnenkomt altijd
 * 300 ms tegen, ook als het er al is. Bij een tik die een venster opent is dat te voelen.
 *
 * Mislukt het laden (geen verbinding), dan blijft de pagina staan: nog twee pogingen, daarna een melding en sluit(), zodat de knop
 * weer gewoon werkt. Is de klant intussen naar een andere pagina, dan gaat het venster niet meer open.
 */
export function Later<P extends object>({
  laad,
  open,
  nodig = open,
  sluit,
  mislukt = GEEN_VERBINDING,
  geef,
}: {
  /** Haalt het onderdeel op: een vaste functie buiten het onderdeel. */
  laad: () => Promise<ComponentType<P>>;
  /** De klant wil het venster zien. */
  open: boolean;
  /** Al ophalen voordat iemand het wil zien. */
  nodig?: boolean;
  /** Zet open weer uit. */
  sluit: () => void;
  /** Wat er staat als het niet lukt. */
  mislukt?: string;
  /** De eigenschappen van het onderdeel zelf. */
  geef: P;
}) {
  const [Onderdeel, zet] = useState<ComponentType<P> | null>(null);
  const [traag, setTraag] = useState(false);
  const [fout, setFout] = useState(0); // welke melding er staat; 0 is geen
  const dicht = useEffectEvent(sluit);

  useEffect(() => {
    if (Onderdeel || !(open || nodig)) return;
    let weg = false;
    let klok: ReturnType<typeof setTimeout>;
    const pad = location.pathname;
    const elders = () => open && location.pathname !== pad;
    const meld = open ? setTimeout(() => setTraag(true), MELD_LADEN) : undefined;
    const haal = (keer: number) =>
      laad().then(
        (o) => {
          if (weg) return;
          if (elders()) dicht();
          setFout(0);
          zet(() => o);
        },
        () => {
          if (weg) return;
          if (keer < OPNIEUW.length && navigator.onLine) klok = setTimeout(() => haal(keer + 1), OPNIEUW[keer]);
          else if (open) {
            if (!elders()) setFout((n) => n + 1);
            dicht();
          }
        },
      );
    void haal(0);
    return () => {
      weg = true;
      clearTimeout(klok);
      clearTimeout(meld);
      setTraag(false);
      if (elders()) dicht();
    };
  }, [laad, open, nodig, Onderdeel]);

  useEffect(() => {
    if (!fout) return;
    const klok = setTimeout(() => setFout(0), MELD_FOUT);
    return () => clearTimeout(klok);
  }, [fout]);

  if (Onderdeel) return <Onderdeel {...geef} />;
  if (open) {
    return (
      <Bovenop>
        <p role="status" className="sr-only">
          {traag && "Even geduld"}
        </p>
      </Bovenop>
    );
  }
  return (
    fout > 0 && (
      <Bovenop key={fout}>
        {/* Boven de vaste bestelbalk, als die er is. */}
        <p role="alert" className="pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto w-fit rounded-xl bg-ink px-4 py-3 text-tekst font-medium text-white in-[body:has([data-buybar])]:bottom-24">
          {mislukt}
        </p>
      </Bovenop>
    )
  );
}
