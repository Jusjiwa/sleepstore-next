"use client";
// Rij kaarten op gewone browserscroll met scroll snap: vegen op de telefoon, slepen met de muis, pijlknoppen en
// pijltjestoetsen. Geen pakket. De kaarten zelf zijn server-HTML; dit eiland regelt alleen het schuiven.
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";
import { SPEELRUIMTE, useSleepRij } from "./useSleepRij";

interface Stand {
  klaar: boolean;
  begin: boolean;
  eind: boolean;
}

export function Slider({
  label,
  vorm = "tegels",
  kop,
  className = "",
  rijClassName = "",
  children,
}: {
  /** Naam van de rij voor schermlezers. */
  label: string;
  /** tegels: grote pijl op de rand van de foto. recensies: twee pijlen in de titelregel. */
  vorm?: "tegels" | "recensies";
  /** Titel boven de rij; alleen bij recensies, daar staan de pijlen ernaast. */
  kop?: ReactNode;
  className?: string;
  rijClassName?: string;
  children: ReactNode;
}) {
  const rijRef = useRef<HTMLUListElement>(null);
  const [stand, setStand] = useState<Stand>({ klaar: false, begin: true, eind: false });

  const meet = useCallback(() => {
    const el = rijRef.current;
    if (!el) return;
    const rest = parseFloat(getComputedStyle(el).paddingLeft);
    // Eerst alles lezen, dan pas schrijven en alleen wat verandert: dit loopt bij elk beeldje van het schuiven.
    const { scrollLeft, clientWidth, scrollWidth } = el;
    const kaarten = Array.from(el.children) as HTMLElement[];
    const buiten = kaarten.map((li) => {
      const links = li.offsetLeft - scrollLeft;
      return String(links < rest - SPEELRUIMTE || links + li.offsetWidth > clientWidth - rest + SPEELRUIMTE);
    });
    kaarten.forEach((li, i) => li.dataset.buiten !== buiten[i] && (li.dataset.buiten = buiten[i]));
    if (!el.dataset.klaar) el.dataset.klaar = "true";
    const begin = scrollLeft <= SPEELRUIMTE;
    const eind = scrollLeft >= scrollWidth - clientWidth - SPEELRUIMTE;
    setStand((s) => (s.klaar && s.begin === begin && s.eind === eind ? s : { klaar: true, begin, eind }));
  }, []);

  useEffect(() => {
    const el = rijRef.current;
    if (!el) return;
    let frame = 0;
    const plan = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(meet);
    };
    const kijker = new ResizeObserver(plan);
    kijker.observe(el);
    el.addEventListener("scroll", plan, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      kijker.disconnect();
      el.removeEventListener("scroll", plan);
    };
  }, [meet]);

  const { verder, handvatten } = useSleepRij(rijRef);
  const past = stand.begin && stand.eind;
  const pijl = (richting: 1 | -1, uiterlijk: string, teken: string, uit = false) => {
    const Teken = richting === 1 ? ChevronRightIcon : ChevronLeftIcon;
    return (
      <button type="button" disabled={uit} onClick={() => verder(richting)} aria-label={`${label}: ${richting === 1 ? "volgende" : "vorige"}`} className={uiterlijk}>
        <Teken className={teken} strokeWidth={2.25} />
      </button>
    );
  };
  const groot =
    "absolute z-10 hidden size-18 place-items-center rounded-full border border-sand-deep bg-paper shadow-pijl indruk top-[calc(var(--tegel)*0.75-2.25rem)] focus-visible:rounded-full muis:bg-sand md:grid";
  const klein = "grid size-11 place-items-center rounded-full border border-line bg-paper indruk focus-visible:rounded-full enabled:muis:bg-sand disabled:opacity-40";

  return (
    <div data-vorm={vorm} className={`rij-om relative ${className}`}>
      {kop && (
        <div className="flex items-start justify-between gap-6">
          <div className="min-w-0 flex-1">{kop}</div>
          {vorm === "recensies" && !past && (
            <div className="hidden shrink-0 gap-2 pt-0.5 md:flex">
              {pijl(-1, klein, "size-5", stand.begin)}
              {pijl(1, klein, "size-5", stand.eind)}
            </div>
          )}
        </div>
      )}
      <ul
        ref={rijRef}
        tabIndex={0}
        aria-label={label}
        {...handvatten}
        className={`rij ${rijClassName}`}
      >
        {Children.map(children, (kaart) => (
          <li>{kaart}</li>
        ))}
      </ul>
      {vorm === "tegels" && stand.klaar && !stand.begin && pijl(-1, `${groot} -left-9`, "size-7")}
      {vorm === "tegels" && stand.klaar && !stand.eind && pijl(1, `${groot} -right-9`, "size-7")}
    </div>
  );
}
