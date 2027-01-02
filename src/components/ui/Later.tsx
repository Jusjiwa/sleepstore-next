"use client";
import { useEffect, useState, type ComponentType } from "react";

/**
 * Haalt een onderdeel pas op als het nodig is, zoals next/dynamic, maar zonder Suspense: React houdt wat zo binnenkomt altijd
 * 300 ms tegen, ook als het er al is. Bij een tik die een venster opent is dat te voelen. Mislukt het laden, dan is dat
 * een gewone fout van de pagina, net als bij next/dynamic. laad: een vaste functie buiten het onderdeel.
 */
export function Later<P extends object>({ laad, nodig = true, geef }: { laad: () => Promise<ComponentType<P>>; nodig?: boolean; /** De eigenschappen van het onderdeel zelf. */ geef: P }) {
  const [Onderdeel, zet] = useState<ComponentType<P> | null>(null);
  useEffect(() => {
    if (!nodig) return;
    let weg = false;
    laad().then(
      (o) => !weg && zet(() => o),
      (fout) =>
        !weg &&
        zet(() => {
          throw fout;
        }),
    );
    return () => void (weg = true);
  }, [laad, nodig]);
  return Onderdeel && <Onderdeel {...geef} />;
}
