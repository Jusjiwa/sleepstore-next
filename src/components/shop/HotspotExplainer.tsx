"use client";
// "Kijk binnenin": een productfoto met genummerde punten en ernaast per punt een uitklapper met uitleg.
// Een tik op een punt opent de bijbehorende uitleg; een uitklapper openen licht het punt op de foto op.
// De punten lopen vanzelf door, met een lijntje dat laat zien hoe lang het huidige punt nog blijft staan.
// Herbruikbaar: geef een foto en een set punten mee (zie config/extras.ts). Overgenomen van de december site.
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import type { LocalImage } from "@/config/extras";
import type { HotspotSet } from "@/lib/hotspots";
import { ChevronIcon } from "../Icons";
import { Heading } from "@/components/Heading";

/**
 * Genummerd rondje: blauw als het punt gekozen is (blauw = selectie), anders donker. Op de foto 32 px; in de lijst
 * 24 px, zodat het in een gewone uitklaprij past.
 */
const badge = (active: boolean, size = "h-8 w-8 text-sm") =>
  `grid ${size} shrink-0 place-items-center rounded-full font-bold text-white transition-colors duration-150 ${active ? "bg-selected" : "bg-ink"}`;

export function HotspotExplainer({
  image,
  set,
  crop = { top: 0, bottom: 0 },
  tilt,
  shadow,
  side = "right",
  children,
}: {
  image: LocalImage;
  set: HotspotSet;
  /** Hoeveel procent van de foto boven en onder buiten beeld blijft (lege ruimte rond het product). */
  crop?: { top: number; bottom: number };
  /**
   * Speelse stand van een vrijstaand product: iets kleiner en licht gekanteld (graden, positief = met de klok mee).
   * De punten draaien mee met de foto; de cijfers blijven recht staan.
   */
  tilt?: { rotate: number; scale: number };
  /** Kleine stilstaande grondschaduw onder een recht staand product (een gekanteld product heeft zijn eigen schaduw). */
  shadow?: boolean;
  /** Aan welke kant de uitleg staat op desktop. */
  side?: "left" | "right";
  /** Los onder de uitklappers, bijvoorbeeld een keurmerk. */
  children?: ReactNode;
}) {
  const [active, setActive] = useState<string | null>(set.items[0]?.id ?? null);
  // Vanzelf doorlopen tot de bezoeker zelf iets kiest; daarna bepaalt hij het tempo.
  const [auto, setAuto] = useState(true);
  const [inView, setInView] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const choose = (id: string) => {
    setAuto(false);
    setActive(id);
  };
  const next = () => setActive((current) => set.items[(set.items.findIndex((item) => item.id === current) + 1) % set.items.length].id);

  // De foto vult de volle breedte; boven en onder valt de lege ruimte buiten het vak. De punten staan in
  // procenten van de hele foto, dus de foto ligt als geheel in het vak en schuift alleen omhoog.
  const visible = (100 - crop.top - crop.bottom) / 100;

  return (
    <section ref={root} aria-labelledby="binnenin" className="group/binnenin shell py-16 lg:py-28">
      <div className="mx-auto max-w-[62ch] text-center">
        <Heading as="h2" id="binnenin" className="text-3xl lg:text-4xl">
          {set.title}
        </Heading>
        {set.intro && <p className="mt-3 text-muted">{set.intro}</p>}
      </div>

      <div className="mt-8 grid items-center gap-8 lg:mt-12 lg:grid-cols-[2fr_1fr] lg:gap-12">
        {/* Het product staat vrij op de pagina, zonder vak of achtergrond, over twee derde van de breedte. */}
        <div className={`relative w-full ${shadow && !tilt ? "max-lg:mb-6" : ""} ${side === "left" ? "lg:order-2" : ""}`} style={{ aspectRatio: `${image.width} / ${image.height * visible}` }}>
          {/* Gekanteld product: het zweeft heel licht op en neer boven een schaduw op de grond die mee ademt. Alleen een
              grondschaduw, geen schaduw op het product zelf (keuze van de eigenaar). De schaduw is langwerpig, zoals het
              product, en volgt de kanteling: links, waar het product het dichtst bij de grond is, donker en compact; naar
              rechts, waar het hoger hangt, lichter en verder uitgewaaierd. */}
          {tilt && (
            <span
              aria-hidden="true"
              className="absolute -bottom-[10%] left-[5%] h-[11%] w-[94%] bg-[radial-gradient(ellipse_24%_30%_at_28%_50%,rgb(31_28_24/0.30),transparent),radial-gradient(ellipse_42%_42%_at_40%_50%,rgb(31_28_24/0.14),transparent),radial-gradient(ellipse_50%_50%_at_52%_50%,rgb(31_28_24/0.07),transparent)] blur-md motion-safe:animate-[float-shadow_3.2s_ease-in-out_infinite_alternate]"
              style={{ animationPlayState: inView ? "running" : "paused" }}
            />
          )}
          {shadow && !tilt && (
            // Zelfde opbouw en sterkte als de schaduw onder het gekantelde product, maar gelijkmatig rond het midden.
            // De schaduw ligt helemaal onder het fotovak: het zwevende vak is door zijn beweging een eigen laag, waardoor
            // het wit van de foto dekkend is en een schaduw die eronder doorloopt met een harde rand zou afsnijden.
            // Snijd de foto daarom (crop.bottom) af tot vlak onder het product.
            <span
              aria-hidden="true"
              className="absolute -bottom-[20%] left-[4%] h-[15%] w-[92%] bg-[radial-gradient(ellipse_30%_30%_at_50%_50%,rgb(31_28_24/0.30),transparent),radial-gradient(ellipse_44%_42%_at_50%_50%,rgb(31_28_24/0.14),transparent),radial-gradient(ellipse_50%_50%_at_50%_50%,rgb(31_28_24/0.07),transparent)] blur-md motion-safe:animate-[float-shadow_3.2s_ease-in-out_infinite_alternate]"
              style={{ animationPlayState: inView ? "running" : "paused" }}
            />
          )}
          {/* Recht staand product: dit vak snijdt de lege ruimte boven en onder de foto weg; de schaduw valt erbuiten. */}
          {/* Zweeft licht op en neer als er een schaduw onder ligt (gekanteld product, of recht staand met shadow). */}
          <div
            className={`absolute ${tilt ? "inset-0" : shadow ? "inset-x-0 -top-[5%] bottom-[5%] overflow-hidden" : "inset-0 overflow-hidden"} ${tilt || shadow ? "motion-safe:animate-[float-y_3.2s_ease-in-out_infinite_alternate]" : ""}`}
            style={tilt || shadow ? { animationPlayState: inView ? "running" : "paused" } : undefined}
          >
          <div className="absolute left-0 w-full" style={{ aspectRatio: `${image.width} / ${image.height}`, top: `${-crop.top / visible}%`, transform: tilt ? `rotate(${tilt.rotate}deg) scale(${tilt.scale})` : undefined }}>
            <Image src={image.src} width={image.width} height={image.height} alt={image.alt} sizes="(min-width: 1024px) 820px, 100vw" className="h-full w-full object-cover mix-blend-multiply" />
            {set.items.map((item, i) => (
              // Tikvlak van 44 px rond een rondje van 32 px, gecentreerd op het punt.
              <button
                key={item.id}
                type="button"
                aria-label={`${i + 1}. ${item.title}`}
                aria-expanded={active === item.id}
                onClick={() => choose(item.id)}
                style={{ left: `${item.x}%`, top: `${item.y}%` }}
                className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
              >
                <span className={`${badge(active === item.id)} shadow-float ring-2 ring-paper`} style={tilt ? { rotate: `${-tilt.rotate}deg` } : undefined}>
                  {i + 1}
                </span>
              </button>
            ))}
          </div>
          </div>
        </div>

        {/* Dezelfde maten als de andere uitklappers op de site (productdetails, veelgestelde vragen): lijn boven de
            eerste rij, rijen van 56 px met 12 px boven en onder, 20 px onder de uitleg. */}
        <div>
        <div className="border-t border-line">
          {set.items.map((item, i) => (
            <details
              key={item.id}
              open={active === item.id}
              className="group relative border-b border-line"
              // Eén tegelijk open: wat de bezoeker opent wordt het gekozen punt; sluit hij het, dan is er geen gekozen punt.
              onToggle={(e) => {
                const open = e.currentTarget.open;
                setActive((current) => (open ? item.id : current === item.id ? null : current));
              }}
            >
              <summary onClick={() => setAuto(false)} className="flex min-h-14 items-center gap-3 py-3 font-display text-lg leading-snug">
                <span aria-hidden="true" className={`${badge(active === item.id, "h-6 w-6 text-xs")} font-sans`}>
                  {i + 1}
                </span>
                <span className="flex-1">{item.title}</span>
                <ChevronIcon className="chev h-5 w-5 transition-transform" />
              </summary>
              <p className="pb-5 pl-9 pr-8 text-muted">{item.text}</p>
              {/* Voortgang op de onderlijn: vult zich in 6 seconden en gaat dan naar het volgende punt. De animatie is
                  zelf de klok. Hij pauzeert bij aanwijzen of focus en zolang het blok buiten beeld is; wie minder
                  beweging wil (prefers-reduced-motion) krijgt geen lijn en dus ook geen automatisch doorlopen. */}
              {auto && active === item.id && set.items.length > 1 && (
                <span
                  aria-hidden="true"
                  onAnimationEnd={next}
                  style={inView ? undefined : { animationPlayState: "paused" }}
                  className="absolute -bottom-px left-0 h-0.5 w-full origin-left animate-[hotspot-progress_6s_linear_forwards] bg-selected group-hover/binnenin:[animation-play-state:paused] group-focus-within/binnenin:[animation-play-state:paused] motion-reduce:hidden"
                />
              )}
            </details>
          ))}
        </div>
        {children}
        </div>
      </div>
    </section>
  );
}
