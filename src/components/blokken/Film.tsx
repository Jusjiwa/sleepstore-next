"use client";
import Image from "next/image";
import { useState } from "react";
import { NogNodig } from "../ui/Vragen";

/**
 * Poster met afspeelknop. De film zelf wordt pas opgehaald na een tik: er staat daarvoor geen <video> in de pagina.
 * adres null: er is nog geen film ingesteld. In de demo zegt het blok dat na een tik; live is er dan geen knop.
 */
export function Film({ adres, poster, duur, titel, demo }: { adres: string | null; poster: string; duur?: string; titel: string; demo: boolean }) {
  const [getikt, setGetikt] = useState(false);
  if (getikt && adres) {
    // De knop verdwijnt: de focus gaat naar de film, zodat het toetsenbord daar verder kan.
    return <video ref={(el) => el?.focus()} src={adres} poster={poster} controls autoPlay playsInline aria-label={titel} className="absolute inset-0 size-full bg-ink object-contain" />;
  }
  return (
    <>
      <Image src={poster} fill alt="" sizes="(min-width: 768px) 996px, 100vw" className="object-cover object-[50%_30%]" />
      {getikt && <NogNodig className="absolute inset-x-4 top-4 bg-paper">Filmadres nog nodig</NogNodig>}
      {(adres || demo) && (
        <>
          {/* De hele foto is aan te tikken; het rondje laat zien dat het een film is. */}
          <button type="button" onClick={() => setGetikt(true)} aria-label={`Film afspelen: ${titel}`} className="group absolute inset-0 focus-visible:-outline-offset-4">
            <span className="absolute bottom-4 left-4 grid size-11 place-items-center rounded-full bg-white/30 text-white backdrop-blur-xl transition-[background-color,scale] duration-(--duration-press) ease-out group-active:scale-95 groep-muis:bg-white/45 md:bottom-6 md:left-6 md:size-16">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5.5 md:size-7">
                <path d="M6 4.5v15a1.2 1.2 0 0 0 1.8 1l12.5-7.5a1.2 1.2 0 0 0 0-2L7.8 3.5a1.2 1.2 0 0 0-1.8 1z" fill="currentColor" stroke="currentColor" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
          {duur && (
            <span className="letter-klein pointer-events-none absolute bottom-4 right-4 rounded-full bg-paper px-3 py-1 font-bold text-ink md:bottom-6 md:right-6">
              <span className="sr-only">Duur </span>
              {duur}
            </span>
          )}
        </>
      )}
    </>
  );
}
