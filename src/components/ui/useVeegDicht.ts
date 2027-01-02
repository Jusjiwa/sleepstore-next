"use client";
// Een blad op de telefoon naar beneden vegen om het te sluiten: dezelfde weg als hij kwam. Het blad volgt de vinger een op een;
// na het loslaten doet de CSS overgang van de dialoog de rest. Alleen met een vinger en alleen op telefoonbreedte.
import { useEffect, type RefObject } from "react";
import { curve, tijd } from "@/lib/beweging";

const GRENS = 6; // px voordat duidelijk is welke kant de veeg op gaat
const DEEL = 0.4; // zo'n groot deel van het blad weg: dan sluit het
const VEEG = 0.5; // px per ms: een snelle veeg sluit ook, hoe kort hij ook is
const TERUG = -0.2; // px per ms: wie op het laatst terugveegt wil niet sluiten
const STIL = 50; // ms zonder beweging voor het loslaten telt niet meer als veeg

export function useVeegDicht(dialoog: RefObject<HTMLDialogElement | null>, aanwezig: boolean) {
  useEffect(() => {
    const el = dialoog.current;
    if (!el || !aanwezig) return;
    let veeg: { id: number; x: number; y: number; begin: number; weg: number; hoogte: number; t: number; vorigeY: number; snelheid: number; actief: boolean; laag: Animation | null } | null = null;
    let klok: ReturnType<typeof setTimeout>;

    /** De donkere laag is steeds precies zo licht als het blad weg is. */
    const laag = (van: number, naar: number, duur: number) => el.animate([{ opacity: van }, { opacity: naar }], { duration: duur, easing: duur === 1000 ? "linear" : curve("--ease-blad"), fill: "forwards", pseudoElement: "::backdrop" });
    const vinger = (e: TouchEvent) => Array.from(e.changedTouches).find((t) => t.identifier === veeg?.id);

    const begin = (e: TouchEvent) => {
      if (veeg) return; // een tweede vinger doet niet mee
      const doel = e.target as Element;
      if (!el.open || e.touches.length > 1 || doel.closest("dialog") !== el || doel.closest("input, select, textarea") || matchMedia("(min-width: 48rem)").matches) return;
      if ((el.firstElementChild?.scrollTop ?? 0) > 0) return; // eerst terug naar boven scrollen
      const { identifier, clientX, clientY } = e.changedTouches[0];
      // Komt hij nog binnen, of gaat hij net terug, dan begint de veeg waar hij nu op het scherm staat.
      const nu = new DOMMatrixReadOnly(getComputedStyle(el).transform).m42;
      veeg = { id: identifier, x: clientX, y: clientY, begin: nu, weg: nu, hoogte: el.offsetHeight, t: e.timeStamp, vorigeY: clientY, snelheid: 0, actief: false, laag: null };
    };
    const beweeg = (e: TouchEvent) => {
      const t = vinger(e);
      if (!veeg || !t) return;
      const dy = t.clientY - veeg.y;
      if (!veeg.actief) {
        const dx = Math.abs(t.clientX - veeg.x);
        if (Math.max(dx, Math.abs(dy)) < GRENS) return;
        if (dy < 0 || dx > dy || !e.cancelable) return void (veeg = null); // omhoog of opzij: gewoon scrollen
        veeg.actief = true;
        veeg.y = t.clientY;
        veeg.laag = laag(1, 0, 1000);
        veeg.laag.pause();
        el.dataset.veegt = "";
        delete el.dataset.terug;
      }
      e.preventDefault();
      const weg = veeg.begin + t.clientY - veeg.y;
      veeg.weg = weg > 0 ? weg : weg * 0.2; // voorbij de rand geeft hij nog maar een beetje mee
      el.style.transform = `translateY(${veeg.weg}px)`;
      if (veeg.laag) veeg.laag.currentTime = 1000 * Math.min(1, Math.max(0, veeg.weg / veeg.hoogte));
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
      const duur = tijd(sluit ? "--duration-blad-uit" : "--duration-venster-uit");
      const nog = laag(1 - Math.min(1, Math.max(0, v.weg / v.hoogte)), sluit ? 0 : 1, duur);
      v.laag?.cancel();
      delete el.dataset.veegt;
      if (!sluit) el.dataset.terug = "";
      // Bij minder beweging vervaagt hij waar je hem losliet, in plaats van verder te schuiven.
      const stil = sluit && getComputedStyle(el).getPropertyValue("--dicht").trim() === "none";
      if (!stil) el.style.transform = "";
      if (sluit) el.close(); // meteen, in hetzelfde beeldje; onClose van de dialoog vertelt het verder
      clearTimeout(klok);
      klok = setTimeout(() => {
        nog.cancel();
        el.style.transform = "";
        delete el.dataset.terug;
      }, duur);
    };

    el.addEventListener("touchstart", begin, { passive: true });
    el.addEventListener("touchmove", beweeg, { passive: false });
    el.addEventListener("touchend", eind);
    el.addEventListener("touchcancel", eind);
    return () => {
      clearTimeout(klok);
      el.removeEventListener("touchstart", begin);
      el.removeEventListener("touchmove", beweeg);
      el.removeEventListener("touchend", eind);
      el.removeEventListener("touchcancel", eind);
    };
  }, [dialoog, aanwezig]);
}
