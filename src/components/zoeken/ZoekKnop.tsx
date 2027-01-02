"use client";
// Opent het zoekscherm. In de kop een icoon dat zonder JavaScript gewoon naar /zoeken gaat; in het telefoonmenu een pil.
import Link from "next/link";
import { useState } from "react";
import { LINKS } from "@/lib/view/links";
import { haalVooraf } from "@/lib/vooraf";
import { SearchIcon } from "../Icons";
import { Later } from "../ui/Later";

const laad = () => import("./ZoekVenster");
const laadVenster = () => laad().then((m) => m.ZoekVenster);
/** Alvast ophalen zodra iemand de knop nadert, zodat het scherm er bij de tik meteen staat. */
const vooruit = () => haalVooraf(() => laad().then((m) => m.haalZoekbron()));

export function ZoekIcoon() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Link
        href={LINKS.zoeken}
        prefetch={false}
        aria-label="Zoeken"
        aria-haspopup="dialog"
        onPointerEnter={vooruit}
        onFocus={vooruit}
        onPointerDown={vooruit}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          setOpen(true);
        }}
        className="-mx-0.5 grid size-11 place-items-center rounded-full indruk focus-visible:rounded-full"
      >
        <SearchIcon className="size-6" />
      </Link>
      <Later laad={laadVenster} open={open} sluit={() => setOpen(false)} geef={{ id: "zoek-kop", open, onSluit: () => setOpen(false) }} />
    </>
  );
}

/** Ziet eruit als het zoekveld. Het scherm zelf laadt mee met het menu (klaar), anders opent iOS geen toetsenbord. */
export function ZoekPil({ klaar }: { klaar: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onPointerDown={vooruit} onClick={() => setOpen(true)} className="veld relative flex! items-center rounded-full! pl-6! text-left text-muted focus-visible:rounded-full!">
        Zoek een product
        <span className="absolute right-1.25 top-1/2 grid size-9.5 -translate-y-1/2 place-items-center rounded-full bg-sand text-ink">
          <SearchIcon className="size-5" />
        </span>
      </button>
      <Later laad={laadVenster} open={open} nodig={klaar} sluit={() => setOpen(false)} geef={{ id: "zoek-menu", open, onSluit: () => setOpen(false) }} />
    </>
  );
}
