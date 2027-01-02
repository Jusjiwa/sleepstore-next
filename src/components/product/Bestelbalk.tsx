"use client";
import Image from "next/image";
import { bedragKaart, dollars } from "@/lib/money";
import { Knop } from "../ui/Knop";

/** Vaste balk onderin zodra de bestelknop voorbij is. Desktop: foto, naam en prijs; telefoon: foto, keuze en prijs. */
export function Bestelbalk({ naam, keuze, cents, foto, onBestel, zicht = true, los = false }: { naam: string; keuze: string; cents: number; foto: string | null; onBestel: () => void; /** false: schuift onder de rand weg. */ zicht?: boolean; /** Alleen voor de controlepagina: gewoon in de pagina in plaats van vast onderin. */ los?: boolean }) {
  return (
    <div {...(los ? {} : { "data-zicht": zicht, "data-buybar": zicht ? "" : undefined })} className={`border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] shadow-bar ${los ? "w-full" : "bestelbalk fixed inset-x-0 bottom-0 z-30"}`}>
      <div className="inhoud flex h-18 items-center gap-2.5 md:gap-3">
        <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-sand md:size-12">{foto && <Image src={foto} alt="" fill sizes="48px" className="object-cover" />}</span>
        <p className="min-w-0 flex-1">
          <span className="letter-klein block truncate text-muted md:hidden">{keuze || naam}</span>
          <span className="block truncate text-knop font-bold leading-5 max-md:hidden">{naam}</span>
          <span className="flex items-baseline gap-2 text-titel-t leading-5.5">
            <span className="font-medium">
              <span className="sr-only">SRD </span>
              {bedragKaart(cents)}
            </span>
            <span className="letter-klein text-muted">{dollars(cents)}</span>
          </span>
        </p>
        <Knop onClick={onBestel} className="min-h-12 shrink-0 whitespace-nowrap px-3! max-md:w-32.5 md:w-39.5">
          In winkelmand
        </Knop>
      </div>
    </div>
  );
}
