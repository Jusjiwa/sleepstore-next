"use client";
// Een blad op de telefoon naar beneden vegen om het te sluiten: dezelfde weg als hij kwam. Het blad volgt de vinger een op een;
// na het loslaten doet de CSS overgang van de dialoog de rest. Alleen met een vinger en alleen op telefoonbreedte.
import { useEffect, useRef, type RefObject } from "react";
import { curve, tijd } from "@/lib/beweging";

const GRENS = 6; // px voordat duidelijk is welke kant de veeg op gaat
const DEEL = 0.4; // zo'n groot deel van het blad weg: dan sluit het
const VEEG = 0.5; // px per ms: een snelle veeg sluit ook, hoe kort hij ook is
const TERUG = -0.2; // px per ms: wie op het laatst terugveegt wil niet sluiten
const STIL = 50; // ms zonder beweging voor het loslaten telt niet meer als veeg
const LAAG = 1000; // lengte van de stilstaande animatie waarin de donkere laag met de vinger meeschuift; niet te zien, alleen een rekenmaat

/** Geeft een functie terug voor vlak voor showModal(): wie net wegveegde en meteen weer opent, houdt zo niets over van die veeg. */
export function useVeegDicht(dialoog: RefObject<HTMLDialogElement | null>, aanwezig: boolean) {
  const voorOpenen = useRef(() => {});
  useEffect(() => {
    const el = dialoog.current;
    if (!el || !aanwezig) return;
    let veeg: { id: number; x: number; y: number; begin: number; weg: number; hoogte: number; t: number; vorigeY: number; snelheid: number; actief: boolean; laag: Animation | null } | null = null;
    let klok: ReturnType<typeof setTimeout>;
    let nog: Animation | null = null; // de donkere laag na het loslaten
    const ruimOp = () => {
      clearTimeout(klok);
      nog?.cancel();
      nog = null;
      el.style.transform = "";
      delete el.dataset.terug;
    };

    /** De donkere laag is steeds precies zo licht als het blad weg is. */
    const laag = (van: number, naar: number, duur: number) => el.animate([{ opacity: van }, { opacity: naar }], { duration: duur, easing: duur === LAAG ? "linear" : curve("--ease-blad"), fill: "forwards", pseudoElement: "::backdrop" });
    voorOpenen.current = () => {
      const nu = nog && +getComputedStyle(el, "::backdrop").opacity;
      ruimOp();
      if (nu === null) return;
      // De laag was nog aan het weggaan: dan komt hij terug vanaf waar hij is, in de tijd van het venster zelf.
      const duur = tijd("--in", el);
      nog = laag(nu, 1, duur);
      klok = setTimeout(ruimOp, duur);
    };
    const vinger = (e: TouchEvent) => Array.from(e.changedTouches).find((t) => t.identifier === veeg?.id);

    const begin = (e: TouchEvent) => {
      if (veeg) return; // een tweede vinger doet niet mee
      const doel = e.target as Element;
      if (!el.open || e.touches.length > 1 || doel.closest("dialog") !== el || doel.closest("input, select, textarea") || matchMedia("(min-width: 48rem)").matches) return;
      if ((el.firstElementChild?.scrollTop ?? 0) > 0) return; // eerst terug naar boven scrollen
      const { identifier, clientX, clientY } = e.changedTouches[0];
      veeg = { id: identifier, x: clientX, y: clientY, begin: 0, weg: 0, hoogte: el.offsetHeight, t: e.timeStamp, vorigeY: clientY, snelheid: 0, actief: false, laag: null };
    };
    const beweeg = (e: TouchEvent) => {
      const t = vinger(e);
      if (!veeg || !t) return;
      const dy = t.clientY - veeg.y;
      if (!veeg.actief) {
        const dx = Math.abs(t.clientX - veeg.x);
        // iOS beslist bij de eerste beweging wie de veeg krijgt. Gaat die omlaag, dan is hij meteen van ons; anders veert de pagina mee.
        if (dy > 0 && dy >= dx && e.cancelable) e.preventDefault();
        if (Math.max(dx, Math.abs(dy)) < GRENS) return;
        if (dy < 0 || dx > dy || !e.cancelable) return void (veeg = null); // omhoog of opzij: gewoon scrollen
        veeg.actief = true;
        veeg.y = t.clientY;
        // Komt hij nog binnen, of gaat hij net terug, dan begint de veeg waar hij op dit moment op het scherm staat.
        veeg.begin = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
        ruimOp();
        veeg.laag = laag(1, 0, LAAG);
        veeg.laag.pause();
        el.dataset.veegt = "";
      }
      e.preventDefault();
      const weg = veeg.begin + t.clientY - veeg.y;
      veeg.weg = weg > 0 ? weg : weg * 0.2; // voorbij de rand geeft hij nog maar een beetje mee
      el.style.transform = `translateY(${veeg.weg}px)`;
      if (veeg.laag) veeg.laag.currentTime = LAAG * Math.min(1, Math.max(0, veeg.weg / veeg.hoogte));
      veeg.snelheid = (t.clientY - veeg.vorigeY) / Math.max(e.timeStamp - veeg.t, 8);
      veeg.vorigeY = t.clientY;
      veeg.t = e.timeStamp;
    };
    const eind = (e: TouchEvent) => {
      if (!veeg || !vinger(e)) return;
      const v = veeg;
      veeg = null;
      if (!v.actief) return;
      e.preventDefault(); // dit was geen tik op wat er onder de vinger ligt
      const snelheid = e.type === "touchcancel" || e.timeStamp - v.t > STIL ? 0 : v.snelheid;
      const sluit = e.type !== "touchcancel" && snelheid > TERUG && (v.weg > v.hoogte * DEEL || snelheid > VEEG);
      if (!sluit) el.dataset.terug = "";
      const duur = tijd(sluit ? "--uit" : "--in", el);
      nog = laag(1 - Math.min(1, Math.max(0, v.weg / v.hoogte)), sluit ? 0 : 1, duur);
      v.laag?.cancel();
      delete el.dataset.veegt;
      // Bij minder beweging vervaagt hij waar je hem losliet, in plaats van verder te schuiven.
      const stil = sluit && getComputedStyle(el).getPropertyValue("--dicht").trim() === "none";
      if (!stil) el.style.transform = "";
      if (sluit) el.close(); // meteen, in hetzelfde beeldje; onClose van de dialoog vertelt het verder
      klok = setTimeout(ruimOp, duur);
    };

    el.addEventListener("touchstart", begin, { passive: true });
    el.addEventListener("touchmove", beweeg, { passive: false });
    el.addEventListener("touchend", eind);
    el.addEventListener("touchcancel", eind);
    return () => {
      ruimOp();
      el.removeEventListener("touchstart", begin);
      el.removeEventListener("touchmove", beweeg);
      el.removeEventListener("touchend", eind);
      el.removeEventListener("touchcancel", eind);
    };
  }, [dialoog, aanwezig]);
  return voorOpenen;
}
