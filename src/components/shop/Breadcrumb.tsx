import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "../Icons";

/**
 * Op een telefoon één terugknop naar het niveau erboven (eigenaar, 14 december: een kruimelpad mag nooit over twee
 * regels lopen). Vanaf tablet het volledige kruimelpad op één regel.
 */
export function Breadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  const parents = [{ href: "/", label: "Home" }, ...items.filter((i) => i.href)];
  const back = parents[parents.length - 1];
  return (
    <nav aria-label="Kruimelpad" className="text-muted">
      <Link href={back.href!} className="-ml-1 inline-flex h-11 items-center gap-1 pr-2 text-lg text-ink sm:hidden">
        <ChevronLeftIcon className="h-5 w-5" />
        {back.label === "Home" ? "Terug naar home" : back.label}
      </Link>
      <ol className="hidden items-center gap-1.5 whitespace-nowrap sm:flex">
        <li><Link href="/" className="underline-offset-4 hover:underline">Home</Link></li>
        {items.map((it) => (
          <li key={it.label} className="flex min-w-0 items-center gap-1.5">
            <ChevronRightIcon className="h-4 w-4 shrink-0" />
            {it.href ? <Link href={it.href} className="underline-offset-4 hover:underline">{it.label}</Link> : <span aria-current="page" className="truncate text-ink">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
