import Image from "next/image";
import Link from "next/link";
import { LINKS } from "@/lib/view/links";

export const Logo = ({ className = "", eerst = false, vooraf = true }: { className?: string; eerst?: boolean; /** Uit waar de homepage een andere zone is: daar laadt hij toch opnieuw. */ vooraf?: boolean }) => (
  <Link href={LINKS.home} prefetch={vooraf ? undefined : false} aria-label="SleepStore, naar de homepage" className="relative block after:absolute after:-inset-y-2 after:inset-x-0">
    <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" preload={eerst} sizes="163px" className={className} />
  </Link>
);
