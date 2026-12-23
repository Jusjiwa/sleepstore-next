// Kop van de site.
// Telefoon: menupilletje links, logo in het midden, account en winkelmand rechts (menu schuift van onder omhoog).
// Desktop (eigenaar, 14 december): logo links, zoekveld in het midden, account en winkelmand rechts, en daaronder
// een dunne menubalk met de categorieën.
// Server Component; alleen het menuknopje en de winkelmandteller zijn kleine client eilanden.
import Image from "next/image";
import Link from "next/link";
import { CATEGORIES } from "@/config/structure";
import { ACCOUNTS_ENABLED } from "@/lib/flags";
import { CheckIcon, UserIcon } from "../Icons";
import { StickyHeader } from "../StickyHeader";
import { CartButton } from "./CartButton";
import { MenuButton } from "./MenuButton";
import { SearchBar } from "./SearchBar";

const USPS = ["Gratis ophalen in Hermitage Mall", "Zaterdag bezorgd in Paramaribo", "Kom voelen en testen in de winkel"];

const Logo = ({ className }: { className: string }) => (
  <Link href="/" aria-label="SleepStore, naar de homepage" className="flex h-11 items-center">
    <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" priority sizes="160px" className={`w-auto ${className}`} />
  </Link>
);

export function Header({ notice }: { notice?: string | null }) {
  return (
    <>
      <div>
        {notice && <p className="bg-ink px-4 py-1.5 text-center text-sm text-white">{notice}</p>}
        <div className="bg-sand text-sm text-muted">
          <ul className="shell grid h-9 items-center justify-center overflow-hidden whitespace-nowrap md:flex md:gap-8">
            {USPS.map((usp, i) => (
              <li
                key={usp}
                style={{ animationDelay: `${i * 4}s` }}
                className={`flex items-center justify-center gap-1.5 max-md:col-start-1 max-md:row-start-1 max-md:motion-safe:animate-[usp-rotate_12s_infinite_both] ${i > 0 ? "max-md:motion-reduce:hidden" : ""}`}
              >
                <CheckIcon className="h-4 w-4" />
                {usp}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <StickyHeader>
        {/* Telefoon en tablet */}
        <div className="shell grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:hidden">
          <div>
            <MenuButton />
          </div>
          <Logo className="h-7" />
          <div className="flex items-center justify-end gap-1">
            {ACCOUNTS_ENABLED && (
              <Link href="/account" aria-label="Mijn account" className="grid h-11 w-11 place-items-center rounded-full hover:bg-sand">
                <UserIcon className="h-6 w-6" />
              </Link>
            )}
            <CartButton />
          </div>
        </div>
        {/* Desktop */}
        <div className="hidden lg:block">
          <div className="shell grid h-[4.5rem] grid-cols-[1fr_minmax(0,34rem)_1fr] items-center gap-8">
            <Logo className="h-8" />
            <SearchBar />
            <div className="flex items-center justify-end gap-2">
              {ACCOUNTS_ENABLED && (
                <Link href="/account" className="flex h-11 items-center gap-2 rounded-full px-3 hover:bg-sand">
                  <UserIcon className="h-6 w-6" />
                  Mijn account
                </Link>
              )}
              <CartButton />
            </div>
          </div>
          <nav aria-label="Categorieën" className="border-t border-line">
            <ul className="shell flex h-11 items-center justify-center gap-8">
              {CATEGORIES.map((c) => (
                <li key={c.slug}>
                  <Link href={`/${c.slug}`} className="flex h-11 items-center border-b-2 border-transparent text-[0.95rem] hover:border-ink">
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </StickyHeader>
    </>
  );
}
