"use client";
// Tweede helft van later-tekenen (globals.css): staat de pagina er, dan maakt de browser de rest alsnog op, één sectie per rustig
// moment. Dat houdt niemand op, en daarna is alles precies zoals zonder later-tekenen: elke hoogte klopt en er wordt niets afgesneden.
import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function Uittekenen() {
  const pad = usePathname();
  useEffect(() => {
    if (!("requestIdleCallback" in window)) return;
    const stukken = [...document.querySelectorAll<HTMLElement>(".sectie, .later-tekenen")];
    let beurt = 0;
    const volgende = () => {
      const stuk = stukken.shift();
      if (!stuk) return;
      stuk.style.contentVisibility = "visible";
      beurt = requestIdleCallback(volgende);
    };
    beurt = requestIdleCallback(volgende);
    return () => cancelIdleCallback(beurt);
  }, [pad]);
  return null;
}
