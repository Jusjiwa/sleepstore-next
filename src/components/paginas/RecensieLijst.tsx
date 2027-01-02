"use client";
// Alle recensies, twaalf tegelijk (Paper, pagina 11). Na "Toon meer" gaat de focus naar de eerste nieuwe kaart.
import { useEffect, useRef, useState } from "react";
import type { Recensie } from "@/lib/view/types";
import { Recensiekaart } from "../blokken/Recensiekaart";
import { Knop } from "../ui/Knop";

export function RecensieLijst({ recensies, stap = 12 }: { recensies: Recensie[]; stap?: number }) {
  const [aantal, setAantal] = useState(stap);
  const lijst = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (aantal > stap) (lijst.current?.children[aantal - stap] as HTMLElement | undefined)?.focus({ preventScroll: true });
  }, [aantal, stap]);

  return (
    <>
      <ul ref={lijst} className="grid gap-4 md:grid-cols-2 md:gap-6 kop:grid-cols-3">
        {recensies.slice(0, aantal).map((r) => (
          <li key={r.naam} tabIndex={-1} className="min-w-0 rounded-xl outline-none">
            <Recensiekaart recensie={r} voluit />
          </li>
        ))}
      </ul>
      {aantal < recensies.length && (
        <div className="mt-6 grid justify-items-center md:mt-10">
          <Knop soort="tweede" onClick={() => setAantal((n) => n + stap)} className="w-full md:w-75">
            Toon meer
          </Knop>
        </div>
      )}
    </>
  );
}
