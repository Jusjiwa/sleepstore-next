"use client";
// Rij kaarten op gewone browserscroll met scroll snap: vegen op de telefoon, slepen met de muis, pijlknoppen en
// pijltjestoetsen. Geen pakket. De kaarten zelf zijn server-HTML; dit eiland regelt alleen het schuiven.
import { Children, useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";

const DUUR = 300; // --duration-slider
const SPEELRUIMTE = 4; // px verschil dat nog als "op zijn plek" telt
const SLEEPGRENS = 6; // px voordat een muisdruk slepen wordt en geen klik meer is
/** Een pop-up van een kaart zit in de rij, maar wat je daarin doet is niet voor de rij bedoeld. */
const inPopup = (e: { target: EventTarget }) => (e.target as Element).closest("dialog") !== null;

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
  const rij = useRef<HTMLUListElement>(null);
  const beweging = useRef(0);
  const sleep = useRef<{ x: number; scroll: number; actief: boolean; laatste: [number, number][] } | null>(null);
  const negeerKlik = useRef(false);
  const [stand, setStand] = useState<Stand>({ klaar: false, begin: true, eind: false });

  const meet = useCallback(() => {
    const el = rij.current;
    if (!el) return;
    const rest = parseFloat(getComputedStyle(el).paddingLeft);
    for (const li of el.children as Iterable<HTMLElement>) {
      const links = li.offsetLeft - el.scrollLeft;
      const binnen = links >= rest - SPEELRUIMTE && links + li.offsetWidth <= el.clientWidth - rest + SPEELRUIMTE;
      li.dataset.buiten = String(!binnen);
    }
    el.dataset.klaar = "true";
    const begin = el.scrollLeft <= SPEELRUIMTE;
    const eind = el.scrollLeft >= el.scrollWidth - el.clientWidth - SPEELRUIMTE;
    setStand((s) => (s.klaar && s.begin === begin && s.eind === eind ? s : { klaar: true, begin, eind }));
  }, []);

  useEffect(() => {
    const el = rij.current;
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
      cancelAnimationFrame(beweging.current);
      kijker.disconnect();
      el.removeEventListener("scroll", plan);
    };
  }, [meet]);

  /** Schuift in 300 ms naar een plek. Het snappen gaat even uit, anders trekt de browser tegen de beweging in. */
  const naar = (doel: number) => {
    const el = rij.current;
    if (!el) return;
    cancelAnimationFrame(beweging.current);
    const einde = Math.max(0, Math.min(doel, el.scrollWidth - el.clientWidth));
    const klaar = () => {
      el.scrollLeft = einde;
      el.style.scrollSnapType = "";
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return klaar();
    const van = el.scrollLeft;
    let start = 0;
    el.style.scrollSnapType = "none";
    const stap = (nu: number) => {
      start ||= nu;
      const t = Math.min(1, (nu - start) / DUUR);
      el.scrollLeft = van + (einde - van) * (1 - (1 - t) ** 4);
      if (t < 1) beweging.current = requestAnimationFrame(stap);
      else klaar();
    };
    beweging.current = requestAnimationFrame(stap);
  };

  /** De scrollplekken waarop een kaart precies links in de inhoud staat. */
  const plekken = () => {
    const el = rij.current!;
    const rest = parseFloat(getComputedStyle(el).paddingLeft);
    return (Array.from(el.children) as HTMLElement[]).map((li) => li.offsetLeft - rest);
  };
  const kaartVerder = (richting: 1 | -1) => {
    const nu = rij.current!.scrollLeft;
    const p = plekken();
    naar(richting === 1 ? (p.find((x) => x > nu + SPEELRUIMTE) ?? Infinity) : (p.findLast((x) => x < nu - SPEELRUIMTE) ?? 0));
  };

  const toets = (e: KeyboardEvent) => {
    if (inPopup(e)) return;
    const actie = { ArrowRight: () => kaartVerder(1), ArrowLeft: () => kaartVerder(-1), Home: () => naar(0), End: () => naar(Infinity) }[e.key];
    if (!actie) return;
    e.preventDefault();
    actie();
  };

  // Slepen met de muis. Vegen met een vinger doet de browser zelf.
  const pak = (e: PointerEvent<HTMLUListElement>) => {
    negeerKlik.current = false;
    if (e.pointerType !== "mouse" || e.button !== 0 || inPopup(e)) return;
    sleep.current = { x: e.clientX, scroll: e.currentTarget.scrollLeft, actief: false, laatste: [] };
  };
  const trek = (e: PointerEvent<HTMLUListElement>) => {
    const s = sleep.current;
    if (!s) return;
    const el = e.currentTarget;
    if (e.buttons === 0) return laatLos(e); // losgelaten buiten het venster
    const dx = e.clientX - s.x;
    if (!s.actief) {
      if (Math.abs(dx) < SLEEPGRENS) return;
      s.actief = true;
      cancelAnimationFrame(beweging.current);
      el.style.scrollSnapType = "";
      el.dataset.sleept = "true";
      el.setPointerCapture(e.pointerId);
    }
    el.scrollLeft = s.scroll - dx;
    s.laatste = [...s.laatste.slice(-4), [e.timeStamp, e.clientX]];
  };
  const laatLos = (e: PointerEvent<HTMLUListElement>) => {
    const s = sleep.current;
    sleep.current = null;
    if (!s?.actief) return;
    const el = e.currentTarget;
    negeerKlik.current = true;
    // Een korte veeg met de muis telt door: 150 ms vooruit met de snelheid van de laatste beweging.
    const [t0, x0] = s.laatste[0] ?? [e.timeStamp, e.clientX];
    const snelheid = e.timeStamp - t0 > 0 ? (x0 - e.clientX) / (e.timeStamp - t0) : 0;
    const gewenst = el.scrollLeft + snelheid * 150;
    const doel = plekken().reduce((beste, p) => (Math.abs(p - gewenst) < Math.abs(beste - gewenst) ? p : beste));
    naar(doel);
    delete el.dataset.sleept;
  };
  const klik = (e: MouseEvent) => {
    if (!negeerKlik.current) return;
    negeerKlik.current = false;
    e.preventDefault();
    e.stopPropagation();
  };

  const past = stand.begin && stand.eind;
  const pijl = (richting: 1 | -1, uiterlijk: string, teken: string, uit = false) => {
    const Teken = richting === 1 ? ChevronRightIcon : ChevronLeftIcon;
    return (
      <button type="button" disabled={uit} onClick={() => kaartVerder(richting)} aria-label={`${label}: ${richting === 1 ? "volgende" : "vorige"}`} className={uiterlijk}>
        <Teken className={teken} strokeWidth={2.25} />
      </button>
    );
  };
  const groot =
    "absolute z-10 hidden size-18 place-items-center rounded-full border border-sand-deep bg-paper shadow-pijl transition-[background-color,scale] duration-(--duration-press) ease-out top-[calc(var(--tegel)*0.75-2.25rem)] focus-visible:rounded-full active:scale-97 muis:bg-sand md:grid";
  const klein = "grid size-11 place-items-center rounded-full border border-line bg-paper transition-[background-color,opacity,scale] duration-(--duration-press) ease-out focus-visible:rounded-full enabled:active:scale-97 enabled:muis:bg-sand disabled:opacity-40";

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
        ref={rij}
        tabIndex={0}
        aria-label={label}
        onKeyDown={toets}
        onPointerDown={pak}
        onPointerMove={trek}
        onPointerUp={laatLos}
        onPointerCancel={laatLos}
        onClickCapture={klik}
        onDragStart={(e) => !inPopup(e) && e.preventDefault()}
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
