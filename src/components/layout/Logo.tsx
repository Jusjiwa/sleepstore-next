import Image from "next/image";
import Link from "next/link";
import { LINKS } from "@/lib/view/links";

export const Logo = ({ className = "", eerst = false }: { className?: string; eerst?: boolean }) => (
  <Link href={LINKS.home} aria-label="SleepStore, naar de homepage" className="relative block after:absolute after:-inset-y-2 after:inset-x-0">
    <Image src="/brand/sleepstore-logo.png" width={1478} height={371} alt="" preload={eerst} sizes="163px" className={className} />
  </Link>
);
