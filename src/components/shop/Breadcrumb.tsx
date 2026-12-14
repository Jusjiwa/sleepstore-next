import Link from "next/link";
import { ChevronRightIcon } from "../Icons";

/** Kruimelpad boven categorie en productpagina's: helpt de klant terug en Google met de structuur. */
export function Breadcrumb({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Kruimelpad" className="text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        <li><Link href="/" className="underline-offset-4 hover:underline">Home</Link></li>
        {items.map((it) => (
          <li key={it.label} className="flex items-center gap-1.5">
            <ChevronRightIcon className="h-4 w-4" />
            {it.href ? <Link href={it.href} className="underline-offset-4 hover:underline">{it.label}</Link> : <span aria-current="page" className="text-ink">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
