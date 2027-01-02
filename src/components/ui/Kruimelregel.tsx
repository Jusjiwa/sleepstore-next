import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";

/** Desktop: Home, tussenstap, pagina. Telefoon: een regel terug naar de laatste tussenstap. */
export function Kruimelregel({ tussen = [], pagina }: { tussen?: { naam: string; href: string }[]; pagina: string }) {
  const stappen = [{ naam: "Home", href: "/" }, ...tussen];
  const terug = stappen[stappen.length - 1];
  return (
    <nav aria-label="Kruimelpad">
      <Link href={terug.href} className="letter-tekst relative -ml-1 inline-flex h-11 items-center gap-1 md:hidden">
        <ChevronLeftIcon className="size-5" />
        Terug naar {terug.href === "/" ? "home" : terug.naam}
      </Link>
      <ol className="letter-klein hidden items-center gap-2 pt-6 md:flex">
        {stappen.map((s) => (
          <li key={s.href} className="flex items-center gap-2 text-muted">
            <Link href={s.href} className="relative after:absolute after:-inset-x-1 after:-inset-y-3 muis:text-ink muis:streep">
              {s.naam}
            </Link>
            <ChevronRightIcon className="size-4" />
          </li>
        ))}
        <li aria-current="page">{pagina}</li>
      </ol>
    </nav>
  );
}
