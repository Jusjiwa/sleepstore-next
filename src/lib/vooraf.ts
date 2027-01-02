"use client";
// Vensters laden pas als iemand ze nodig heeft. Zodat er bij de tik niets meer te wachten valt, halen we ze op zodra iemand de knop
// nadert, en op de telefoon (daar nadert niemand) in een rustig moment nadat de pagina klaar is.
import { useEffect } from "react";

type Laad = () => Promise<unknown>;
/** Mislukt dit, dan haalt de tik zelf het opnieuw op (components/ui/Later.tsx). */
export const haalVooraf = (laad: Laad) => void laad().catch(() => {});

const gepland = new Set<Laad>();
/** laad: een vaste functie buiten het onderdeel; hoeveel knoppen er ook op de pagina staan, hij wordt een keer gepland. ookMetMuis: ook als er een muis is. */
export function useVooraf(laad: Laad, { aan = true, ookMetMuis = false } = {}) {
  useEffect(() => {
    if (!aan || gepland.has(laad) || (!ookMetMuis && matchMedia("(hover: hover)").matches)) return;
    // Wie zijn databundel spaart, betaalt niet voor iets wat hij misschien nooit opent.
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
    gepland.add(laad);
    const haal = () => haalVooraf(laad);
    const plan = () => ("requestIdleCallback" in window ? requestIdleCallback(haal) : setTimeout(haal, 1000));
    if (document.readyState === "complete") plan();
    else addEventListener("load", plan, { once: true });
  }, [laad, aan, ookMetMuis]);
}
