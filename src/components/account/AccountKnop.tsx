"use client";
// Het poppetje in de kop. Ingelogd: gewoon een link naar Mijn account. Niet ingelogd: de pop-up, op de pagina waar je bent.
// Het formulier laadt pas als iemand de knop nadert, zodat de kop op elke pagina licht blijft.
import Link from "next/link";
import type { MouseEvent } from "react";
import { LINKS } from "@/lib/view/links";
import { useInlogVenster } from "../afrekenen/useInlogVenster";
import { UserIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";
import { wasIngelogd } from "./sessie";

const KLAAR = {
  kop: "Je bent ingelogd",
  inhoud: (
    <KnopLink href={LINKS.account} prefetch={false} vol>
      Naar Mijn account
    </KnopLink>
  ),
};

export function AccountKnop() {
  const { openInloggen, vooraf, venster } = useInlogVenster(KLAAR);
  const klik = (e: MouseEvent<HTMLAnchorElement>) => {
    // Nieuw tabblad, al ingelogd of al op Mijn account: gewoon de link volgen.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || wasIngelogd() || location.pathname.startsWith(LINKS.account)) return;
    e.preventDefault();
    e.currentTarget.focus(); // Safari doet dit niet zelf, en na sluiten moet de focus hier terugkomen
    openInloggen();
  };
  return (
    <>
      <Link href={LINKS.account} prefetch={false} aria-label="Mijn account" onClick={klik} onPointerEnter={vooraf} onFocus={vooraf} onPointerDown={vooraf} className="-mx-0.5 grid size-11 place-items-center rounded-full indruk focus-visible:rounded-full">
        <UserIcon className="size-6" />
      </Link>
      {venster}
    </>
  );
}
