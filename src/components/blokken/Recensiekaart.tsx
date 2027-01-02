"use client";
// Een recensie. Past de tekst niet in vijf regels, dan staat er een plusje en opent de hele kaart de volledige tekst.
import { useEffect, useRef, useState } from "react";
import { korteBron } from "@/lib/view/recensies-bron";
import type { Recensie } from "@/lib/view/types";
import { PlusIcon } from "../Icons";
import { Paneel } from "../ui/Paneel";
import { Bronregel } from "./Bronregel";

const Rondje = ({ naam }: { naam: string }) => (
  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sand font-display text-titel md:size-10">
    {naam.charAt(0).toUpperCase()}
  </span>
);

/** kort: waar de maand afgekort staat ("dec 2026") omdat de kaart daar smal is. */
const Naam = ({ recensie, kort }: { recensie: Recensie; kort?: "telefoon" | "tablet" }) => {
  const [smal, breed] = kort === "tablet" ? ["max-md:hidden kop:hidden", "md:max-kop:hidden"] : ["md:hidden", "max-md:hidden"];
  return (
    <div className="min-w-0 flex-1">
      <p className="letter-klein truncate font-bold">{recensie.naam}</p>
      {kort ? (
        <>
          <span className={smal}>
            <Bronregel bron={korteBron(recensie.bron)} />
          </span>
          <span className={breed}>
            <Bronregel bron={recensie.bron} />
          </span>
        </>
      ) : (
        <Bronregel bron={recensie.bron} />
      )}
    </div>
  );
};

/** voluit: op de recensiepagina is de kaart op de telefoon breed genoeg voor de hele maand; in de rij niet. */
export function Recensiekaart({ recensie, voluit = false }: { recensie: Recensie; voluit?: boolean }) {
  const tekst = useRef<HTMLParagraphElement>(null);
  // Schatting voor de eerste weergave; daarna meet de kaart of de tekst echt past.
  const [teLang, setTeLang] = useState(recensie.tekst.length > 190);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = tekst.current;
    if (!el) return;
    const kijker = new ResizeObserver(() => setTeLang(el.scrollHeight > el.clientHeight + 2));
    kijker.observe(el);
    return () => kijker.disconnect();
  }, []);

  return (
    <article className={`relative flex h-full min-h-58 flex-col justify-between gap-6 rounded-xl bg-paper p-6 shadow-recensie ${teLang ? "muis:shadow-recensie-hover" : ""}`}>
      <p ref={tekst} className="letter-tekst line-clamp-5 whitespace-pre-line">
        {recensie.tekst}
      </p>
      <div className="flex items-center gap-3">
        <Rondje naam={recensie.naam} />
        <Naam recensie={recensie} kort={voluit ? "tablet" : "telefoon"} />
        {teLang && (
          <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`Lees de hele recensie van ${recensie.naam}`} className="group size-8 shrink-0 rounded-full after:absolute after:inset-0 after:rounded-xl focus-visible:rounded-full">
            {/* Alleen het rondje krimpt: zou de knop zelf krimpen, dan krimpt tijdens het drukken ook het tikvlak over de hele kaart. */}
            <span className="indruk-groep grid size-8 place-items-center rounded-full bg-sand">
              <PlusIcon className="size-4" strokeWidth={2.25} />
            </span>
          </button>
        )}
      </div>
      <Paneel open={open} onSluit={() => setOpen(false)} label={`Recensie van ${recensie.naam}`}>
        <p className="letter-tekst whitespace-pre-line">{recensie.tekst}</p>
        <div className="mt-6 flex items-center gap-3">
          <Rondje naam={recensie.naam} />
          <Naam recensie={recensie} />
        </div>
      </Paneel>
    </article>
  );
}
