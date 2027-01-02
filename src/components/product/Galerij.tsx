"use client";
// Foto's van een product, in de volgorde van de winkel. Telefoon: vegen, met stippen. Vanaf 768: een grote foto met
// twee vakken eronder; de rest opent op volledig scherm. Een video staat op de derde plek en laadt pas na een tik.
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Foto, FilmInGalerij } from "@/lib/view/types";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";
import { SluitKnop } from "../ui/SluitKnop";
import { useSleepRij } from "../ui/useSleepRij";
import { NogNodig } from "../ui/Vragen";

const SPEEL = "M6 4.5v15a1.2 1.2 0 0 0 1.8 1l12.5-7.5a1.2 1.2 0 0 0 0-2L7.8 3.5a1.2 1.2 0 0 0-1.8 1z";

function Film({ film }: { film: FilmInGalerij }) {
  const [speelt, setSpeelt] = useState(false);
  // De knop verdwijnt na de tik: de focus gaat naar de film, zodat het toetsenbord daar verder kan.
  if (speelt) return <video ref={(el) => el?.focus()} src={film.src} poster={film.poster} controls autoPlay playsInline aria-label={film.titel} className="size-full bg-ink object-contain" />;
  return (
    <button type="button" onClick={() => setSpeelt(true)} aria-label={`Afspelen: ${film.titel}`} className="group relative block size-full focus-visible:-outline-offset-4">
      <Image src={film.poster} alt="" fill sizes="(min-width: 1100px) 373px, (min-width: 768px) 50vw, 100vw" className="object-cover" />
      <span className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/30 text-white backdrop-blur-xl indruk-groep groep-muis:bg-white/45">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7">
          <path d={SPEEL} fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
        </svg>
      </span>
    </button>
  );
}

export function Galerij({
  fotos,
  titel,
  film,
  voorop,
  alles = false,
  vierkant = false,
}: {
  fotos: Foto[];
  /** Productnaam, voor de alt tekst van een foto zonder eigen beschrijving. */
  titel: string;
  film?: FilmInGalerij;
  /** Adres van de foto die vooraan moet staan: de foto van de gekozen kleur. */
  voorop?: string | null;
  /** Op desktop alle foto's onder elkaar in paren (hoeslaken), in plaats van drie vakken en een knop "+ 2 foto's". */
  alles?: boolean;
  /** Grote foto op desktop vierkant: het product staat hoog op de foto en mag niet worden afgesneden. */
  vierkant?: boolean;
}) {
  const lijst = voorop && fotos[0]?.src !== voorop ? [fotos.find((f) => f.src === voorop) ?? { src: voorop, alt: "" }, ...fotos.filter((f) => f.src !== voorop)] : fotos;
  const spoor = useRef<HTMLDivElement>(null);
  const venster = useRef<HTMLDialogElement>(null);
  const groot = useRef<HTMLDivElement>(null);
  const sleepSpoor = useSleepRij(spoor);
  const sleepGroot = useSleepRij(groot);
  const [plek, setPlek] = useState(0);
  // null: nog nooit geopend, dan zijn de grote foto's er ook nog niet. Daarna blijft het venster staan, zodat het ook netjes dichtgaat.
  const [zoom, setZoom] = useState<{ foto: number; open: boolean } | null>(null);
  const zoomOpen = zoom?.open ?? false;

  // Een andere kleur: terug naar de eerste foto. Niet bij het laden, want dan kan iemand al aan het vegen zijn.
  const eersteFoto = lijst[0]?.src;
  const vorige = useRef(eersteFoto);
  useEffect(() => {
    if (vorige.current === eersteFoto) return;
    vorige.current = eersteFoto;
    spoor.current?.scrollTo({ left: 0 });
  }, [eersteFoto]);
  // Wie veegt voordat de pagina klaar is, heeft ook meteen de goede stip.
  // In het volgende beeldje: dan is de maat al uitgerekend en kost het geen extra rekenwerk bij het opstarten.
  useEffect(() => {
    const beeld = requestAnimationFrame(() => spoor.current?.dispatchEvent(new Event("scroll")));
    return () => cancelAnimationFrame(beeld);
  }, []);
  useEffect(() => {
    if (!zoom || !zoomOpen) return;
    if (!venster.current?.open) venster.current?.showModal();
    groot.current?.scrollTo({ left: zoom.foto * groot.current.clientWidth });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- alleen bij openen; daarna bladert de klant zelf
  }, [zoomOpen]);

  if (lijst.length === 0) {
    return (
      <div className="grid aspect-square rounded-xl bg-sand p-4 md:aspect-[758/505]">
        <NogNodig className="h-full">Foto nog nodig</NogNodig>
      </div>
    );
  }
  const alt = (i: number) => lijst[i].alt || `${titel}, foto ${i + 1}`;
  // Vakken op volgorde: foto, foto, film, foto... Naast elkaar (desktop) en op een tablet blijven er drie over; met "alles" staan ze op desktop alle onder elkaar.
  const vakken: (number | "film")[] = lijst.map((_, i) => i);
  if (film) vakken.splice(Math.min(2, vakken.length), 0, "film");
  const meer = vakken.length > 1;
  const inBeeld = 3;
  const verborgen = vakken.slice(inBeeld).length;
  const laatste = vakken.slice(0, inBeeld).findLast((v) => v !== "film");

  return (
    <div>
      <div
        ref={spoor}
        {...sleepSpoor.handvatten}
        role="group"
        aria-label="Productfoto's"
        onScroll={(e) => {
          const vak = e.currentTarget.firstElementChild as HTMLElement | null;
          if (vak) setPlek(Math.min(vakken.length - 1, Math.round(e.currentTarget.scrollLeft / (vak.offsetWidth + 8))));
        }}
        className="scrollbar-none relative -mx-(--marge) flex snap-x snap-mandatory scroll-px-(--marge) gap-2 overflow-x-auto px-(--marge) md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0"
      >
        {vakken.map((v, i) => {
          const eerste = i === 0;
          const f = v === "film" ? null : lijst[v];
          return (
            <div
              key={f?.src ?? "film"}
              className={`relative aspect-square shrink-0 snap-start overflow-hidden rounded-xl after:pointer-events-none after:absolute after:inset-0 after:rounded-xl after:border after:border-ink/10 md:w-auto ${f?.vrijstaand ? "bg-paper" : "bg-sand"} ${meer ? "w-[calc(100%-0.75rem)]" : "w-full"} ${eerste ? "md:col-span-2 md:aspect-(--verhouding)" : alles ? "md:aspect-5/4" : "md:aspect-[373/465]"} ${i < inBeeld ? "" : alles ? "md:max-kop:hidden" : "md:hidden"}`}
              style={eerste ? ({ "--verhouding": vierkant ? "1" : alles && f?.breedte && f.hoogte ? (f.breedte / f.hoogte < 0.9 ? "1" : `${f.breedte} / ${f.hoogte}`) : "758 / 505" } as React.CSSProperties) : undefined}
            >
              {v === "film" ? (
                <Film film={film!} />
              ) : (
                <button type="button" onClick={() => setZoom({ foto: v, open: true })} aria-label={`Vergroot foto ${v + 1} van ${lijst.length}`} className="block size-full cursor-zoom-in focus-visible:-outline-offset-4">
                  <Image
                    src={f!.src}
                    alt={alt(v)}
                    fill
                    preload={eerste}
                    sizes={eerste ? "(min-width: 1400px) 758px, (min-width: 1100px) 55vw, 100vw" : "(min-width: 1400px) 373px, (min-width: 1100px) 28vw, (min-width: 768px) 50vw, 100vw"}
                    className={f!.vrijstaand ? "object-contain" : "object-cover"}
                  />
                </button>
              )}
              {verborgen > 0 && v === laatste && (
                <span aria-hidden="true" className={`letter-knop pointer-events-none absolute bottom-4 right-4 rounded-full border border-line bg-paper px-4 py-1.5 max-md:hidden ${alles ? "kop:hidden" : ""}`}>
                  + {verborgen} {verborgen === 1 ? "foto" : "foto's"}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {meer && (
        // De stand wisselt zonder beweging: hij loopt al met je vinger mee. Los geplaatst, zodat het lange streepje de rest niet wegduwt.
        <div aria-hidden="true" className="relative mx-auto mt-3 h-2 md:hidden" style={{ width: `${vakken.length + 0.25}rem` }}>
          {vakken.map((v, i) => (
            <span key={v} className={`absolute left-0 top-0 h-2 rounded-full ${i === plek ? "w-5 bg-selected" : "w-2 bg-ink/20"}`} style={{ translate: `${i + (i > plek ? 0.75 : 0)}rem` }} />
          ))}
        </div>
      )}
      {zoom && (
        <dialog ref={venster} className="scherm" aria-label={`Foto's van ${titel}`} onClose={() => setZoom(zoom && { ...zoom, open: false })}>
          <div className="flex h-full flex-col">
            <div className="flex shrink-0 justify-end p-2">
              <SluitKnop onClick={() => venster.current?.close()} label="Foto's sluiten" />
            </div>
            <div ref={groot} {...sleepGroot.handvatten} tabIndex={0} role="group" aria-label="Foto's op volledig scherm" className="scrollbar-none relative flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto focus-visible:-outline-offset-2">
              {lijst.map((f, i) => (
                <div key={f.src} className="relative h-full w-full shrink-0 snap-start">
                  <Image src={f.src} alt={alt(i)} fill sizes="100vw" className="object-contain" />
                </div>
              ))}
            </div>
            {lijst.length > 1 && (
              <div className="flex shrink-0 justify-center gap-2 p-4">
                <button type="button" aria-label="Vorige foto" onClick={() => sleepGroot.verder(-1)} className="indruk grid size-12 place-items-center rounded-full bg-sand focus-visible:rounded-full muis:bg-sand-deep">
                  <ChevronLeftIcon className="size-5" />
                </button>
                <button type="button" aria-label="Volgende foto" onClick={() => sleepGroot.verder(1)} className="indruk grid size-12 place-items-center rounded-full bg-sand focus-visible:rounded-full muis:bg-sand-deep">
                  <ChevronRightIcon className="size-5" />
                </button>
              </div>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}
