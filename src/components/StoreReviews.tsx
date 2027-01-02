"use client";
// Beoordelingen van de winkel via Trustindex, een externe partij (cdn.trustindex.io). De widgets zijn door de
// eigenaar aangeleverd. De regel bij de titel (cijfer, ster, aantal) is van de site zelf; de lijst met recensies
// komt van Trustindex.
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { SCORE } from "@/lib/view/recensies";
import { ChevronIcon, StarIcon } from "./Icons";

const loaderSrc = (widgetId: string) => `https://cdn.trustindex.io/loader.js?${widgetId}`;
const LIST_WIDGET = "2c4098165e4f3503a5062077912";
/** Tweede widget van de eigenaar (19 november 2026), voor onder "Je bestelling" op de afrekenpagina. */
const CHECKOUT_WIDGET = "fbfafd68656e201ca126cd5406f";
// Het cijfer staat op een plek: lib/view/recensies.ts.
const RATING = { score: SCORE.cijfer, count: SCORE.aantal };
/** Aantal tevreden klanten, opgegeven door de eigenaar (27 november 2026; eerder 2.600+ en 5.800+). Werkt zichzelf niet bij. */
export const CUSTOMERS = "10.000+";

// Trustindex toont dezelfde widget maar één keer per pagina. Daarom is er één vak met de widget, dat verhuist naar
// de plek waar de bezoeker de recensies opent (het schermpje bij de titel of de uitklapper).
let host: HTMLDivElement | null = null;

/**
 * Zet de recensies in het vak. Bij de eerste keer laadt de loader: Trustindex plaatst de widget direct vóór zijn
 * eigen script-tag en toont hem pas zodra hij in beeld is; tot dan staat er een lege plaatshouder.
 */
function showReviews(slot: HTMLElement | null, onError: () => void) {
  if (!slot) return;
  if (!host) {
    host = document.createElement("div");
    const script = document.createElement("script");
    script.src = loaderSrc(LIST_WIDGET);
    script.async = true;
    // Mislukt het laden, dan probeert een volgende keer openen het opnieuw.
    script.addEventListener("error", () => {
      host?.remove();
      host = null;
      onError();
    });
    host.appendChild(script);
  }
  if (host.parentElement !== slot) slot.appendChild(host);
}

/**
 * Compacte regel "4.9/5 ★ 19 recensies"; een tik opent de recensies in een schermpje eronder. `up`: het schermpje klapt
 * naar boven uit (onderaan de hero op een telefoon, waar eronder de knop en de rest van de pagina staan).
 */
export function StoreReviews({ className = "", up = false, customers = false }: { className?: string; up?: boolean; /** "en 10.000+ tevreden klanten!" erachter, zoals op de productpagina's. */ customers?: boolean }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const slot = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Het schermpje begint links onder de regel, maar staat altijd helemaal in beeld (16 px van de schermrand): staat de
  // regel in het midden (de hero op een telefoon), dan schuift het naar binnen en staat het in het midden van het scherm.
  // Zonder dit viel het schermpje daar half buiten beeld.
  // Vóór het tekenen (layout effect), zodat het niet zichtbaar verspringt; opnieuw bij draaien of breder maken.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const box = root.current?.getBoundingClientRect();
      const el = panel.current;
      if (!box || !el) return;
      const width = el.offsetWidth;
      const margin = 16;
      const center = box.left + box.width / 2;
      const left = Math.min(Math.max(box.left, margin), document.documentElement.clientWidth - margin - width);
      el.style.left = `${left - box.left}px`;
      el.style.transformOrigin = `${center - left}px ${up ? "bottom" : "top"}`;
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, up]);

  // Trustindex laadt pas bij het openen. Sluiten met Escape of een tik ernaast.
  useEffect(() => {
    if (!open) return;
    // Stonden de recensies al open in de uitklapper, dan gaan ze daar na het sluiten weer naar terug.
    const cameFrom = host?.parentElement;
    showReviews(slot.current, () => setFailed(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onPointer = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      if (host && cameFrom?.isConnected) cameFrom.appendChild(host);
    };
  }, [open]);

  return (
    <div ref={root} className={`relative flex min-h-7 flex-wrap items-center gap-x-1 ${className}`}>
      {/* De tikzone is hoger dan de regel (44 px) zonder de titel eronder te verschuiven. */}
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)} className="relative flex h-7 items-center gap-1 whitespace-nowrap leading-none tabular-nums after:absolute after:-inset-x-2 after:-inset-y-2">
        <span className="sr-only">
          Beoordeling {RATING.score.replace("/5", "").replace(".", ",")} van de 5 op basis van {RATING.count} recensies. Recensies bekijken.
        </span>
        <span aria-hidden="true" className="font-bold">{RATING.score}</span>
        <StarIcon className="h-4 w-4 fill-[#f5b301] text-[#f5b301]" />
        <span aria-hidden="true" className="underline decoration-1 underline-offset-4">{RATING.count} recensies</span>
      </button>
      {customers && (
        <span className="whitespace-nowrap max-[374px]:text-[15px]">
          {/* "en" valt weg op een telefoon en onder 375 px is dit stukje 15 px, zodat de regel niet afbreekt (keuze van de eigenaar). */}
          <span className="max-sm:hidden">en </span><strong>{CUSTOMERS} tevreden</strong> klanten!
        </span>
      )}
      <div ref={panel} id={panelId} hidden={!open} className={`pop-panel absolute left-0 z-30 max-h-[70vh] ${up ? "bottom-full mb-2" : "top-full mt-2"} w-[min(27rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-white p-4 text-left text-ink shadow-[0_12px_40px_rgb(0_0_0/0.14)]`}>
        <div ref={slot} className="[&:has(.ti-widget)>p]:hidden">
          <p className="text-muted">{failed ? "De recensies konden niet worden geladen. Probeer het later opnieuw." : "Recensies laden…"}</p>
        </div>
      </div>
    </div>
  );
}

/**
 * Laatste uitklapper bij de productdetails: de recensies van de winkel. De widget laadt pas wanneer de bezoeker
 * de uitklapper opent, zodat hij de pagina niet vertraagt voor wie de recensies niet bekijkt.
 */
export function ReviewsAccordion() {
  const slot = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  return (
    <details className="group border-b border-line" onToggle={(e) => e.currentTarget.open && showReviews(slot.current, () => setFailed(true))}>
      <summary className="flex min-h-14 items-center justify-between gap-4 py-3 font-display text-lg leading-snug">
        Recensies
        <ChevronIcon className="chev h-5 w-5 transition-transform" />
      </summary>
      {/* De melding verdwijnt zodra de widget in het vak staat. */}
      <div ref={slot} className="pb-5 [&:has(.ti-widget)>p]:hidden">
        <p className="text-muted">{failed ? "De recensies konden niet worden geladen. Probeer het later opnieuw." : "Recensies laden…"}</p>
      </div>
    </details>
  );
}

/**
 * Recensies van de winkel onder "Je bestelling" op de afrekenpagina: vertrouwen op het moment dat de klant zijn
 * gegevens invult. De widget van Trustindex laadt pas wanneer het vak in de buurt van het beeld komt, zodat hij het
 * formulier niet vertraagt. Mislukt het laden, dan verdwijnt het vak in plaats van een lege plek te laten.
 */
export function CheckoutReviews({ className = "" }: { className?: string }) {
  const slot = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = slot.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Eén keer: Trustindex toont dezelfde widget maar één keer per pagina.
        if (!entry.isIntersecting || el.querySelector("script")) return;
        observer.disconnect();
        const script = document.createElement("script");
        script.src = loaderSrc(CHECKOUT_WIDGET);
        script.async = true;
        script.addEventListener("error", () => el.remove());
        el.appendChild(script);
      },
      { rootMargin: "300px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  // Vaste minimale hoogte (de widget is ongeveer 250 px hoog): laadt hij in, dan schuift wat eronder staat niet weg.
  return <div ref={slot} className={`min-h-64 ${className}`} />;
}
