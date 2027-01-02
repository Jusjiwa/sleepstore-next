"use client";
// Slepen met de muis en pijltjestoetsen voor een rij op gewone browserscroll met scroll snap. Vegen met een vinger doet de
// browser zelf. Gebruikt door de sliders, de galerij en de losse rijen op de telefoon.
import { useEffect, useRef, type DragEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject, type WheelEvent } from "react";
import { curve, tijd } from "@/lib/beweging";

export const SPEELRUIMTE = 4; // px verschil dat nog als "op zijn plek" telt
const SLEEPGRENS = 6; // px voordat een muisdruk slepen wordt en geen klik meer is
const DOORLOOP = 150; // ms die een korte veeg met de muis doortelt
const STIL = 50; // ms zonder beweging voor het loslaten: dan was er geen veeg meer
/** Een pop-up van een kaart en een film met knoppen zitten in de rij, maar wat je daarin doet is niet voor de rij bedoeld. */
const vanIetsAnders = (e: { target: EventTarget; currentTarget: EventTarget }) => {
  const ander = (e.target as Element).closest("dialog, video");
  return ander !== null && ander !== e.currentTarget && (e.currentTarget as Element).contains(ander);
};

interface Sleep {
  x: number;
  scroll: number;
  actief: boolean;
  /** Tijd, plek en snelheid (px per ms) van de laatste beweging. */
  t: number;
  vorigeX: number;
  snelheid: number;
}

export function useSleepRij<E extends HTMLElement>(rijRef: RefObject<E | null>) {
  /** Het schuiven dat nu loopt: waar hij heen gaat en hoe je hem stopt. */
  const onderweg = useRef<{ doel: number; breekAf: () => void } | null>(null);
  const breekAf = () => {
    onderweg.current?.breekAf();
    onderweg.current = null;
  };
  const sleep = useRef<Sleep | null>(null);
  const negeerKlik = useRef(false);
  useEffect(() => () => onderweg.current?.breekAf(), []);
  // Kan de rij schuiven en zit er niets in waar Tab stopt, dan stopt Tab op de rij zelf: daarna werken de pijltjes. Een rij met een
  // eigen tabindex en een rij die op dit scherm helemaal past blijven zoals ze zijn.
  useEffect(() => {
    const el = rijRef.current;
    if (!el || el.hasAttribute("tabindex")) return;
    const kijk = () => {
      const nodig = el.scrollWidth - el.clientWidth > SPEELRUIMTE && !el.querySelector("a[href], button, input, select, summary, [tabindex='0']");
      if (nodig) el.tabIndex = 0;
      else el.removeAttribute("tabindex");
    };
    const wacht = new ResizeObserver(kijk);
    wacht.observe(el);
    return () => wacht.disconnect();
  }, [rijRef]);

  /** Schuift naar een plek. Het snappen gaat even uit, anders trekt de browser tegen de beweging in. direct: zonder beweging. */
  const naar = (doel: number, direct = false) => {
    const el = rijRef.current;
    if (!el) return;
    breekAf();
    const einde = Math.max(0, Math.min(doel, el.scrollWidth - el.clientWidth));
    const klaar = () => {
      onderweg.current = null;
      el.scrollLeft = einde;
      el.style.scrollSnapType = "";
    };
    const duur = direct ? 0 : tijd("--duration-slider");
    const van = el.scrollLeft;
    if (!duur || Math.abs(einde - van) < 1) return klaar();
    el.style.scrollSnapType = "none";
    // Een lege animatie rekent de curve uit de CSS voor ons uit.
    const klok = el.animate(null, { duration: duur, easing: curve("--ease-out") });
    const stap = () => {
      const deel = klok.effect?.getComputedTiming().progress;
      if (deel == null) return klaar();
      el.scrollLeft = van + (einde - van) * deel;
      beeld = requestAnimationFrame(stap);
    };
    let beeld = requestAnimationFrame(stap);
    onderweg.current = {
      doel: einde,
      breekAf: () => {
        cancelAnimationFrame(beeld);
        klok.cancel();
      },
    };
  };
  /** Wie tijdens het schuiven zelf veegt of scrolt, wint. */
  const stop = () => {
    breekAf();
    rijRef.current?.style.removeProperty("scroll-snap-type");
  };

  /** De scrollplekken waarop een kaart precies links in de inhoud staat. */
  const plekken = () => {
    const el = rijRef.current!;
    const rest = parseFloat(getComputedStyle(el).paddingLeft);
    return (Array.from(el.children) as HTMLElement[]).map((kaart) => kaart.offsetLeft - rest);
  };
  const dichtstbij = (gewenst: number) => plekken().reduce((beste, p) => (Math.abs(p - gewenst) < Math.abs(beste - gewenst) ? p : beste));
  const verder = (richting: 1 | -1, direct = false) => {
    // Nog onderweg: de volgende is die na de kaart waar hij heen gaat. Zo telt elke klik.
    const nu = onderweg.current?.doel ?? rijRef.current!.scrollLeft;
    const p = plekken();
    naar(richting === 1 ? (p.find((x) => x > nu + SPEELRUIMTE) ?? Infinity) : (p.findLast((x) => x < nu - SPEELRUIMTE) ?? 0), direct);
  };

  const laatLos = (e: PointerEvent<E>, afgebroken = false) => {
    const s = sleep.current;
    sleep.current = null;
    const el = e.currentTarget;
    // Tijdens het schuiven vastgepakt en zonder slepen losgelaten: alsnog netjes naar de dichtstbijzijnde kaart.
    if (s && !s.actief && el.style.scrollSnapType) return naar(dichtstbij(el.scrollLeft));
    if (!s?.actief) return;
    negeerKlik.current = true;
    const snelheid = afgebroken || e.timeStamp - s.t > STIL ? 0 : s.snelheid;
    naar(dichtstbij(el.scrollLeft + snelheid * DOORLOOP));
    delete el.dataset.sleept;
  };

  return {
    naar,
    verder,
    handvatten: {
      // Met het toetsenbord staat de volgende kaart er meteen: wie een toets ingedrukt houdt moet niet op beweging wachten.
      onKeyDown: (e: KeyboardEvent<E>) => {
        if (vanIetsAnders(e) || e.altKey || e.ctrlKey || e.metaKey) return;
        const actie = { ArrowRight: () => verder(1, true), ArrowLeft: () => verder(-1, true), Home: () => naar(0, true), End: () => naar(Infinity, true) }[e.key];
        if (!actie || e.currentTarget.scrollWidth - e.currentTarget.clientWidth <= SPEELRUIMTE) return;
        e.preventDefault();
        actie();
      },
      onPointerDown: (e: PointerEvent<E>) => {
        negeerKlik.current = false;
        if (vanIetsAnders(e)) return;
        if (e.pointerType !== "mouse") return stop();
        if (e.button !== 0) return;
        breekAf(); // een rij die nog schuift staat meteen stil onder de muis
        sleep.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft, actief: false, t: e.timeStamp, vorigeX: e.clientX, snelheid: 0 };
      },
      onPointerMove: (e: PointerEvent<E>) => {
        const s = sleep.current;
        if (!s) return;
        const el = e.currentTarget;
        if (e.buttons === 0) return laatLos(e, true); // losgelaten buiten het venster
        const dx = e.clientX - s.x;
        if (!s.actief) {
          if (Math.abs(dx) < SLEEPGRENS || el.scrollWidth - el.clientWidth <= SPEELRUIMTE) return;
          s.actief = true;
          el.dataset.sleept = "true";
          el.setPointerCapture(e.pointerId);
        }
        el.scrollLeft = s.scroll - dx;
        if (e.clientX === s.vorigeX) return;
        s.snelheid = (s.vorigeX - e.clientX) / Math.max(e.timeStamp - s.t, 8);
        s.t = e.timeStamp;
        s.vorigeX = e.clientX;
      },
      onPointerUp: (e: PointerEvent<E>) => laatLos(e),
      onPointerCancel: (e: PointerEvent<E>) => laatLos(e, true),
      onWheel: (e: WheelEvent) => Math.abs(e.deltaX) > Math.abs(e.deltaY) && stop(),
      onClickCapture: (e: MouseEvent) => {
        if (!negeerKlik.current) return;
        negeerKlik.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
      onDragStart: (e: DragEvent<E>) => !vanIetsAnders(e) && e.preventDefault(),
    },
  };
}
