// Kop van de site. Telefoon en tablet: menu, logo, mand; deze regel blijft staan bij scrollen. Vanaf 1100 px: logo,
// menu met megamenu, en rechts account, zoeken en mand. De regel met recensies en USP's eronder scrolt gewoon weg.
import Image from "next/image";
import Link from "next/link";
import type { ComponentType } from "react";
import { LINKS } from "@/lib/view/links";
import { menuPunten } from "@/lib/view/menu";
import { UspRegel } from "../blokken/UspRij";
import { SearchIcon, UserIcon } from "../Icons";
import { CartButton } from "./CartButton";
import { Megamenu } from "./Megamenu";
import { TelefoonMenu } from "./TelefoonMenu";

export const Logo = ({ className = "", eerst = false }: { className?: string; eerst?: boolean }) => (
  <Link href={LINKS.home} aria-label="SleepStore, naar de homepage" className="relative block after:absolute after:-inset-y-2 after:inset-x-0">
    <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" preload={eerst} sizes="163px" className={className} />
  </Link>
);

const KopLink = ({ href, label, Teken }: { href: string; label: string; Teken: ComponentType<{ className?: string }> }) => (
  <Link href={href} aria-label={label} className="grid h-11 w-10 place-items-center rounded-full focus-visible:rounded-full">
    <Teken className="size-6" />
  </Link>
);

export async function Header() {
  const punten = await menuPunten();
  return (
    <>
      <header className="z-40 border-b border-line bg-paper max-kop:sticky max-kop:top-0 kop:relative">
        <div className="inhoud grid h-15 grid-cols-[1fr_auto_1fr] items-center kop:hidden">
          <TelefoonMenu punten={punten} />
          <Logo className="h-7.75 w-31" eerst />
          <CartButton className="-mr-2.5 justify-self-end" />
        </div>
        <div className="inhoud hidden h-19.75 items-center justify-between kop:flex">
          <div className="kop:w-41 vol:w-58">
            <Logo className="h-10.25 w-40.75" eerst />
          </div>
          <Megamenu punten={punten} />
          <div className="-mr-2 flex items-center justify-end kop:w-41 vol:w-58">
            <KopLink href={LINKS.account} label="Mijn account" Teken={UserIcon} />
            <KopLink href={LINKS.zoeken} label="Zoeken" Teken={SearchIcon} />
            <CartButton className="w-10!" />
          </div>
        </div>
      </header>
      <UspRegel />
    </>
  );
}
