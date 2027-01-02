"use client";
import { useEffect, useState } from "react";

/** Telt af in seconden: "Opnieuw sturen kan over 30 seconden". */
export function useWacht(): [number, (seconden: number) => void] {
  const [tot, setTot] = useState(0);
  const [over, setOver] = useState(0);
  useEffect(() => {
    if (!tot) return;
    const klok = setInterval(() => {
      const rest = Math.max(0, Math.ceil((tot - Date.now()) / 1000));
      setOver(rest);
      if (rest === 0) clearInterval(klok);
    }, 250);
    return () => clearInterval(klok);
  }, [tot]);
  return [
    over,
    (seconden) => {
      setOver(Math.max(0, Math.ceil(seconden)));
      setTot(Date.now() + seconden * 1000);
    },
  ];
}
