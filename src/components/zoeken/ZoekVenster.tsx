"use client";
// Het zoekscherm: op desktop over de kop met een vlak eronder, op de telefoon het hele scherm.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LINKS } from "@/lib/view/links";
import { zoek, type ZoekBron } from "@/lib/view/zoek";
import { telZoekopdracht } from "@/lib/view/zoeklog";
import { SluitKnop } from "../ui/SluitKnop";
import { ZoekVeld } from "../ui/ZoekVeld";
import { Zoekvoorstel } from "./Zoekvoorstel";

let bezig: Promise<ZoekBron> | null = null;
/** Eén keer per bezoek ophalen. Lukt het niet, dan probeert het volgende openen het opnieuw. */
export function haalZoekbron(): Promise<ZoekBron> {
  bezig ??= fetch("/zoeken/bron").then((r) => (r.ok ? (r.json() as Promise<ZoekBron>) : Promise.reject(new Error("zoekbron"))));
  bezig.catch(() => (bezig = null));
  return bezig;
}

export function ZoekVenster({ open, onSluit, id }: { open: boolean; onSluit: () => void; id: string }) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const veld = useRef<HTMLInputElement>(null);
  const [tekst, setTekst] = useState("");
  // Zonder bron (nog onderweg, of mislukt) werkt het veld gewoon: Enter gaat naar de pagina met resultaten.
  const [bron, setBron] = useState<ZoekBron | null>(null);

  useEffect(() => {
    const el = dialoog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // In dezelfde tik: alleen dan opent iOS het toetsenbord.
      veld.current?.focus();
      haalZoekbron().then(setBron, () => {});
    }
    if (!open && el.open) el.close();
  }, [open]);

  /** Een aangeklikt voorstel, of wissen of sluiten zonder dat er iets te vinden was (Escape wist eerst het veld). Wie naar /zoeken gaat, wordt daar geteld. */
  const tel = (geklikt: boolean) => {
    const uitslag = bron && zoek(bron, tekst);
    if (!uitslag) return;
    const aantal = uitslag.producten.length;
    if (geklikt || aantal + uitslag.categorieen.length === 0) telZoekopdracht(tekst, aantal, geklikt);
  };

  return (
    <dialog
      ref={dialoog}
      aria-label="Zoeken"
      className="scherm zoek"
      onClose={(e) => {
        if (e.target !== e.currentTarget) return;
        tel(false);
        onSluit();
      }}
      onClick={(e) => {
        const link = (e.target as Element).closest("a[href^='/']");
        if (!link && e.target !== e.currentTarget) return;
        if (link?.closest("ul")) tel(true);
        onSluit();
      }}
    >
      <div className="flex h-full flex-col overflow-y-auto overscroll-contain kop:h-auto kop:max-h-dvh">
        <div className="sticky top-0 z-10 shrink-0 bg-paper kop:border-b kop:border-line">
          <div className="inhoud flex items-center gap-2 py-2 kop:grid kop:h-19.75 kop:grid-cols-[1fr_40rem_1fr] kop:gap-0 kop:py-0">
            <Link href={LINKS.home} aria-label="SleepStore, naar de homepage" className="relative after:absolute after:inset-x-0 after:-inset-y-2 max-kop:hidden">
              <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" sizes="163px" className="h-10.25 w-40.75" />
            </Link>
            <ZoekVeld
              id={id}
              veld={veld}
              onWaarde={(nieuw) => {
                if (!nieuw) tel(false);
                setTekst(nieuw);
              }}
              className="min-w-0 flex-1"
            />
            <SluitKnop label="Zoeken sluiten" onClick={onSluit} className="justify-self-end max-kop:-mr-2 kop:-mr-3.5" />
          </div>
        </div>
        <div className="inhoud pb-8 pt-2 kop:min-h-20 kop:py-10">{bron && <Zoekvoorstel bron={bron} tekst={tekst} />}</div>
      </div>
    </dialog>
  );
}
