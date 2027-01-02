"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SluitKnop } from "./SluitKnop";
import { useVeegDicht } from "./useVeegDicht";

/**
 * Pop-up. Sluit met het kruisje, Escape, een klik ernaast of op de telefoon een veeg naar beneden; de browser zet de focus daarna terug op de knop die hem
 * opende. De inhoud staat pas in de pagina na het eerste openen.
 *
 * midden: op desktop in het midden, op de telefoon een blad van onderen.
 * zij: op desktop rechts onder de kop, op de telefoon hetzelfde blad. Geef dan een kop mee; het kruisje staat ernaast.
 */
export function Paneel({ open, onSluit, label, plek = "midden", smal = false, kop, children }: { open: boolean; onSluit: () => void; label: string; /** 480 breed in plaats van 640: inloggen en codes. */ smal?: boolean; plek?: "midden" | "zij"; kop?: ReactNode; children: ReactNode }) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const [gebruikt, setGebruikt] = useState(false);
  if (open && !gebruikt) setGebruikt(true);
  const voorOpenen = useVeegDicht(dialoog, gebruikt);

  useEffect(() => {
    const el = dialoog.current;
    if (!el) return;
    if (open && !el.open) {
      // De kop scrolt op desktop mee weg; het paneel begint waar hij op dit moment eindigt.
      if (plek === "zij") el.style.setProperty("--boven", `${Math.max(0, document.querySelector("header")?.getBoundingClientRect().bottom ?? 0)}px`);
      delete el.dataset.maaktPlaats;
      voorOpenen.current();
      el.showModal();
    }
    if (!open && el.open) el.close();
  }, [open, gebruikt, plek, voorOpenen]);

  if (!gebruikt) return null;
  const zij = plek === "zij";
  return (
    <dialog ref={dialoog} aria-label={label} className={`paneel ${zij ? "zij" : ""} ${smal ? "md:w-120!" : ""}`} onClose={(e) => e.target === e.currentTarget && onSluit()} onClick={(e) => e.target === e.currentTarget && onSluit()}>
      <div className={zij ? "h-full max-h-[88dvh] overflow-y-auto overscroll-contain px-4 pb-8 pt-4 md:max-h-none md:px-8 md:pt-6" : `relative max-h-[88dvh] overflow-y-auto overscroll-contain px-4 pt-17 ${smal ? "pb-6 md:px-6" : "pb-10 md:px-10"}`}>
        {zij ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">{kop}</div>
            <SluitKnop onClick={onSluit} className="-mr-1 md:mr-0" />
          </div>
        ) : (
          <SluitKnop onClick={onSluit} className="absolute right-3 top-3" />
        )}
        {children}
      </div>
    </dialog>
  );
}
