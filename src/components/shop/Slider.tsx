"use client";
// Rij kaarten die je opzij schuift: met de vinger op een telefoon, met de pijltjes op desktop. De browser doet het
// schuiven zelf (scroll snap); dit onderdeel voegt alleen de kop, de pijltjes en hun aan of uit toe. Geen bibliotheek,
// geen automatisch doorlopen.
import { Children, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";
import { Heading } from "../Heading";

export function Slider({ title, id, kicker, band = false, children, itemClass = "w-[62%] sm:w-[38%] lg:w-[calc((100%-3.75rem)/4)]" }: { title: string; id: string; /** Klein label boven de kop. */ kicker?: string; /** Zandkleurige band over de volle breedte: breekt het ritme van de pagina. */ band?: boolean; children: ReactNode; /** Breedte van één kaart per schermmaat. */ itemClass?: string }) {
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const measure = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  const move = (dir: 1 | -1) => track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.9, behavior: "smooth" });
  const arrow = "grid h-12 w-12 place-items-center rounded-full border border-edge bg-paper transition-colors duration-150 enabled:hover:border-ink disabled:opacity-35";

  return (
    <section aria-labelledby={id} className={band ? "mt-14 bg-sand py-12 lg:mt-24 lg:py-20" : "pt-14 lg:pt-20"}>
     <div className="shell">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          {kicker && <p className="kicker mb-2">{kicker}</p>}
          <Heading as="h2" id={id} className="text-3xl lg:text-[2.75rem]">{title}</Heading>
        </div>
        {!(edge.start && edge.end) && (
          <div className="flex shrink-0 gap-2 max-sm:hidden">
            <button type="button" onClick={() => move(-1)} disabled={edge.start} aria-label="Vorige" className={arrow}>
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => move(1)} disabled={edge.end} aria-label="Volgende" className={arrow}>
              <ChevronRightIcon className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>
      <ul ref={track} className="scrollbar-none -mx-4 mt-6 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {Children.map(children, (child) => (
          <li className={`shrink-0 snap-start ${itemClass}`}>{child}</li>
        ))}
      </ul>
     </div>
    </section>
  );
}
