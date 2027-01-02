"use client";
// Menu op de telefoon: vult het hele scherm. Een echte <dialog>, dus Escape en de terugknop van het toestel sluiten
// hem en de focus blijft binnen. Sluit ook zodra je een link kiest of het scherm zo breed wordt dat de desktopkop komt.
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SITE, whatsappHelpUrl } from "@/config/site";
import { LINKS, voorladen } from "@/lib/view/links";
import type { MenuPunt } from "@/lib/view/menu";
import { BerichtIcon, ChevronIcon, ChevronRightIcon, MenuIcon, PhoneIcon, UserIcon } from "../Icons";
import { SluitKnop } from "../ui/SluitKnop";
import { ZoekPil } from "../zoeken/ZoekKnop";

const rij = "flex h-16 w-full items-center justify-between font-display text-sectie-t";
const pil = "flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-sand indruk text-knop font-bold focus-visible:rounded-full active:bg-sand-deep";

export function TelefoonMenu({ punten }: { punten: MenuPunt[] }) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const [geopend, setGeopend] = useState(false);
  const open = () => {
    setGeopend(true);
    dialoog.current?.showModal();
  };
  const sluit = () => dialoog.current?.close();

  useEffect(() => {
    const breed = matchMedia("(min-width: 1100px)");
    const dicht = () => breed.matches && dialoog.current?.close();
    breed.addEventListener("change", dicht);
    return () => breed.removeEventListener("change", dicht);
  }, []);

  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label="Menu openen" onClick={open} className="-ml-3 grid size-11 place-items-center rounded-full indruk focus-visible:rounded-full">
        <MenuIcon className="size-6" />
      </button>
      <dialog ref={dialoog} aria-label="Menu" className="scherm" onClick={(e) => (e.target as Element).closest("a") && sluit()}>
        <div className="flex h-full flex-col">
          <div className="relative grid h-15.25 shrink-0 place-items-center border-b border-line">
            <Link href={LINKS.home} aria-label="SleepStore, naar de homepage" className="grid h-11 place-items-center">
              <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" sizes="163px" className="h-7.75 w-31" />
            </Link>
            <SluitKnop label="Menu sluiten" onClick={sluit} className="absolute right-3 top-1.5" />
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4">
            <div className="pt-2">
              <ZoekPil klaar={geopend} />
            </div>
            <nav aria-label="Menu" className="pt-4">
              <ul>
                {punten.map((p) => (
                  <li key={p.id}>
                    {p.telefoon.length > 0 ? (
                      <details>
                        <summary className={rij}>
                          {p.naam}
                          <ChevronIcon className="chev size-6" />
                        </summary>
                        <ul>
                          {p.telefoon.map((t) => (
                            <li key={t.href}>
                              <Link href={t.href} prefetch={voorladen(t.href)} className="flex h-14 items-center pl-4 font-display text-kaart-t">
                                {t.naam}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      <Link href={p.href} prefetch={voorladen(p.href)} className={rij}>
                        {p.naam}
                        <ChevronRightIcon className="size-6" />
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
            <Link href={LINKS.account} prefetch={false} className="mt-6 flex h-12 shrink-0 items-center gap-3 font-display text-kaart-t">
              <UserIcon className="size-6" />
              Mijn account
            </Link>
            <div className="mt-auto flex shrink-0 gap-2 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
              <a href={`tel:${SITE.phone.tel}`} className={pil}>
                <PhoneIcon className="size-6" />
                Bel {SITE.phone.display}
              </a>
              <a href={whatsappHelpUrl()} className={pil}>
                <BerichtIcon className="size-6" />
                WhatsApp ons
              </a>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
