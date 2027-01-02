"use client";
// Menu op desktop. Opent met de muis (even wachten, zodat langsbewegen niets opent), met een klik en met het toetsenbord:
// Enter of spatie opent, Tab loopt door het paneel, Escape sluit en gaat terug naar de knop.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from "react";
import { voorladen } from "@/lib/view/links";
import type { MenuPunt, MenuRij } from "@/lib/view/menu";
import { ArrowIcon, ChevronIcon } from "../Icons";

const WACHT_OPEN = 90;
const WACHT_DICHT = 160;

export function Megamenu({ punten }: { punten: MenuPunt[] }) {
  // direct: zonder fade. Wisselen tussen menu's hoort meteen te gaan, en met het toetsenbord alles.
  const [{ open, direct }, setStand] = useState<{ open: string | null; direct: boolean }>({ open: null, direct: false });
  const zet = (id: string | null, toetsenbord = false) => setStand((s) => (s.open === id ? s : { open: id, direct: toetsenbord || (s.open !== null && id !== null) }));
  const klok = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nav = useRef<HTMLElement>(null);
  // Met het toetsenbord geopend: een muis die toevallig stil op de pagina ligt mag het menu dan niet weer sluiten.
  const viaToets = useRef(false);

  const straks = (id: string | null, ms: number) => {
    clearTimeout(klok.current);
    klok.current = setTimeout(() => nu(id), ms);
  };
  const nu = (id: string | null, toetsenbord = false) => {
    clearTimeout(klok.current);
    viaToets.current = toetsenbord;
    zet(id, toetsenbord);
  };
  useEffect(() => () => clearTimeout(klok.current), []);

  // Klik naast het menu (ook op de donkere laag op een tablet met muis of vinger).
  useEffect(() => {
    if (!open) return;
    const buiten = (e: globalThis.PointerEvent) => {
      if (!nav.current?.contains(e.target as Node)) zet(null);
    };
    document.addEventListener("pointerdown", buiten);
    return () => document.removeEventListener("pointerdown", buiten);
  }, [open]);

  const muis = (e: PointerEvent, doe: () => unknown) => e.pointerType === "mouse" && doe();
  const toets = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !open) return;
    nav.current?.querySelector<HTMLButtonElement>(`[aria-controls="menu-${open}"]`)?.focus();
    nu(null, true);
  };
  const focusWeg = (e: FocusEvent) => {
    if (open && e.relatedTarget && !nav.current?.contains(e.relatedTarget as Node)) nu(null, true);
  };

  return (
    <nav ref={nav} data-direct={direct} aria-label="Menu" onKeyDown={toets} onBlur={focusWeg} onPointerLeave={(e) => muis(e, () => straks(null, WACHT_DICHT))}>
      <ul className="flex gap-4 min-[1200px]:gap-6 vol:gap-8">
        {punten.map((p) => {
          const isOpen = open === p.id;
          if (p.rijen.length === 0) {
            return (
              <li key={p.id} onPointerEnter={(e) => muis(e, () => straks(null, WACHT_DICHT))}>
                <Link href={p.href} prefetch={voorladen(p.href)} className="letter-tekst flex h-11 items-center">
                  {p.naam}
                </Link>
              </li>
            );
          }
          return (
            <li key={p.id} onPointerEnter={(e) => muis(e, () => (open ? nu(p.id) : straks(p.id, WACHT_OPEN)))}>
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={`menu-${p.id}`}
                // Met de muis staat het menu al open door het aanwijzen; een klik mag het dan niet weer sluiten.
                onClick={(e) => nu(isOpen && e.detail === 0 ? null : p.id, e.detail === 0)}
                className="letter-tekst flex h-11 items-center gap-1 whitespace-nowrap"
              >
                {p.naam}
                <ChevronIcon className="size-4" strokeWidth={2} />
              </button>
              <div id={`menu-${p.id}`} hidden={!isOpen} className="mega absolute inset-x-0 top-full z-10 border-b border-line bg-paper">
                <div className="inhoud relative py-10 before:absolute before:inset-x-0 before:-top-5 before:h-5" onClick={(e) => (e.target as Element).closest("a") && nu(null)}>
                  <Paneel punt={p} />
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {/* Donkere laag over de rest van de pagina, vanaf de onderkant van de kop. */}
      <div hidden={!open} aria-hidden="true" onPointerEnter={(e) => muis(e, () => viaToets.current || straks(null, WACHT_DICHT))} onClick={() => nu(null)} className="mega absolute inset-x-0 top-[calc(100%+1px)] h-dvh bg-veil" />
    </nav>
  );
}

function Paneel({ punt }: { punt: MenuPunt }) {
  const { foto, rijen } = punt;
  // Drie rijen: smalle hoge foto en twee kolommen. Twee rijen: brede foto zo breed als een kolom.
  const hoog = foto && foto.hoogte > foto.breedte;
  return (
    <div className="flex justify-between gap-10">
      <ul className={`grid flex-1 content-start gap-x-10 gap-y-4 ${foto ? "grid-cols-2" : "grid-cols-3"} ${hoog ? "max-w-203.5" : ""}`}>
        {rijen.map((r) => (
          <li key={r.naam}>
            <Rij rij={r} />
          </li>
        ))}
      </ul>
      {foto && (
        <Image
          src={foto.src}
          width={foto.breedte}
          height={foto.hoogte}
          alt=""
          sizes={hoog ? "236px" : "387px"}
          className={`shrink-0 rounded-xl object-cover ${hoog ? "h-74 w-59" : "h-48 w-[calc((100%-5rem)/3)]"}`}
        />
      )}
    </div>
  );
}

function Rij({ rij }: { rij: MenuRij }) {
  return (
    <Link href={rij.href} prefetch={voorladen(rij.href)} className="group flex items-center gap-4 rounded-xl focus-visible:rounded-xl">
      <span className="relative grid size-22 shrink-0 place-items-center overflow-hidden rounded-xl bg-sand transition-colors groep-muis:bg-sand-deep">
        {rij.beeld ? (
          <Image src={rij.beeld.src} width={rij.beeld.breedte} height={rij.beeld.hoogte} alt="" sizes="88px" className="size-full object-cover" />
        ) : (
          <span className="grid size-8 place-items-center rounded-full bg-action transition-colors groep-muis:bg-action-hover">
            <ArrowIcon className="size-4" strokeWidth={2.25} />
          </span>
        )}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="letter-titel">{rij.naam}</span>
        {rij.regel && <span className="letter-klein text-muted">{rij.regel}</span>}
      </span>
    </Link>
  );
}
