"use client";
// Het poppetje in de kop. Ingelogd: gewoon een link naar Mijn account. Niet ingelogd: de pop-up, op de pagina waar je bent.
// Het formulier laadt pas bij de eerste aanraking, zodat de kop op elke pagina licht blijft.
import Link from "next/link";
import { useRef, useState, type MouseEvent } from "react";
import { LINKS } from "@/lib/view/links";
import { UserIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";
import type { InlogVenster } from "./Inloggen";
import { stuurStap, wasIngelogd } from "./sessie";

const laad = () => import("./Inloggen");

export function AccountKnop() {
  const [Venster, setVenster] = useState<typeof InlogVenster | null>(null);
  const [open, setOpen] = useState(false);
  const [wegen, setWegen] = useState<{ wa?: boolean; landen?: string[] }>({});

  // Na het inloggen begint een volgende keer (uitgelogd in een ander tabblad) weer vooraan.
  const [keer, setKeer] = useState(0);
  const gelukt = useRef(false);

  const klik = async (e: MouseEvent<HTMLAnchorElement>) => {
    // Nieuw tabblad, al ingelogd of al op Mijn account: gewoon de link volgen.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || wasIngelogd() || location.pathname.startsWith(LINKS.account)) return;
    e.preventDefault();
    e.currentTarget.focus(); // Safari doet dit niet zelf, en na sluiten moet de focus hier terugkomen
    if (gelukt.current) setKeer(keer + 1);
    gelukt.current = false;
    try {
      const { InlogVenster } = await laad();
      setVenster(() => InlogVenster);
      setOpen(true);
    } catch {
      return location.assign(LINKS.account);
    }
    const r = await stuurStap({ step: "methods" });
    if (r.ok && r.step === "methods") setWegen({ wa: r.wa, landen: r.countries });
  };
  const vooraf = () => void laad().catch(() => {});

  return (
    <>
      <Link href={LINKS.account} prefetch={false} aria-label="Mijn account" onClick={klik} onPointerEnter={vooraf} onFocus={vooraf} className="-mx-0.5 grid size-11 place-items-center rounded-full indruk focus-visible:rounded-full">
        <UserIcon className="size-6" />
      </Link>
      {Venster && (
        <Venster
          key={keer}
          {...wegen}
          open={open}
          onSluit={() => setOpen(false)}
          onStap={stuurStap}
          onKlaar={() => void (gelukt.current = true)}
          klaar={{
            kop: "Je bent ingelogd",
            inhoud: (
              <KnopLink href={LINKS.account} prefetch={false} vol>
                Naar Mijn account
              </KnopLink>
            ),
          }}
        />
      )}
    </>
  );
}
