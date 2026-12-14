// Kop van de site: links het menupilletje, in het midden een klein logo, rechts account en winkelmand.
// Server Component; alleen het menuknopje en de winkelmandteller zijn kleine client eilanden.
import Image from "next/image";
import Link from "next/link";
import { CheckIcon, UserIcon } from "../Icons";
import { StickyHeader } from "../StickyHeader";
import { CartButton } from "./CartButton";
import { MenuButton } from "./MenuButton";

const USPS = ["Gratis ophalen in Hermitage Mall", "Zaterdag bezorgd in Paramaribo", "Kom voelen en testen in de winkel"];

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
        <div className="shell grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:h-[4.5rem]">
          <div>
            <MenuButton />
          </div>
          <Link href="/" aria-label="SleepStore, naar de homepage" className="flex h-11 items-center px-2">
            <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" priority sizes="160px" className="h-7 w-auto lg:h-8" />
          </Link>
          <div className="flex items-center justify-end gap-1">
            <Link href="/account" aria-label="Mijn account" className="grid h-11 w-11 place-items-center rounded-full hover:bg-sand">
              <UserIcon className="h-6 w-6" />
            </Link>
            <CartButton />
          </div>
        </div>
      </StickyHeader>
    </>
  );
}
