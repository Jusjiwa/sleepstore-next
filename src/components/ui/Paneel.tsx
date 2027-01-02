"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SluitKnop } from "./SluitKnop";

/**
 * Pop-up: op desktop in het midden, op de telefoon een blad van onderen. Sluit met het kruisje, Escape of een klik
 * ernaast; de browser zet de focus daarna terug op de knop die hem opende. De inhoud staat pas in de pagina na het
 * eerste openen.
 */
export function Paneel({ open, onSluit, label, children }: { open: boolean; onSluit: () => void; label: string; children: ReactNode }) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const [gebruikt, setGebruikt] = useState(false);
  if (open && !gebruikt) setGebruikt(true);

  useEffect(() => {
    const el = dialoog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open, gebruikt]);

  if (!gebruikt) return null;
  return (
    <dialog ref={dialoog} aria-label={label} className="paneel" onClose={onSluit} onClick={(e) => e.target === e.currentTarget && onSluit()}>
      <div className="relative max-h-[88dvh] overflow-y-auto overscroll-contain px-4 pb-10 pt-17 md:px-10">
        <SluitKnop onClick={onSluit} className="absolute right-3 top-3" />
        {children}
      </div>
    </dialog>
  );
}
