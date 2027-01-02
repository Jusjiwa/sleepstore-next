"use client";
// Opent het zoekscherm. In de kop een icoon dat zonder JavaScript gewoon naar /zoeken gaat; in het telefoonmenu een pil.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { LINKS } from "@/lib/view/links";
import { SearchIcon } from "../Icons";

const laad = () => import("./ZoekVenster");
const ZoekVenster = dynamic(() => laad().then((m) => m.ZoekVenster), { ssr: false });
/** Alvast ophalen zodra iemand de knop nadert, zodat het scherm er bij de tik meteen staat. */
const vooruit = () => void laad().then((m) => m.haalZoekbron().catch(() => {}));

export function ZoekIcoon() {
  const [open, setOpen] = useState<boolean | null>(null);
  return (
    <>
      <Link
        href={LINKS.zoeken}
        prefetch={false}
        aria-label="Zoeken"
        aria-haspopup="dialog"
        onPointerEnter={vooruit}
        onFocus={vooruit}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          setOpen(true);
        }}
        className="grid h-11 w-10 place-items-center rounded-full focus-visible:rounded-full"
      >
        <SearchIcon className="size-6" />
      </Link>
      {open !== null && <ZoekVenster id="zoek-kop" open={open} onSluit={() => setOpen(false)} />}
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
      {klaar && <ZoekVenster id="zoek-menu" open={open} onSluit={() => setOpen(false)} />}
    </>
  );
}
