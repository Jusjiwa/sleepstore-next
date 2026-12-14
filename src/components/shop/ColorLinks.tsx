// Kleurkeuze op de productpagina: elke kleur is een eigen WooCommerce product, dus elk rondje is een gewone link.
// Werkt zonder JavaScript en Google ziet alle kleuren als losse pagina's.
import Link from "next/link";
import type { Swatch } from "@/lib/catalog";

export function ColorLinks({ swatches, currentId }: { swatches: Swatch[]; currentId: number }) {
  if (swatches.length < 2) return null;
  const current = swatches.find((s) => s.product.id === currentId);
  return (
    <fieldset>
      <legend className="text-lg">
        Kleur: <span className="font-semibold">{current?.member.color}</span>
      </legend>
      <ul className="mt-3 flex flex-wrap gap-2.5">
        {swatches.map((s) => {
          const active = s.product.id === currentId;
          const out = s.product.stockStatus === "outofstock";
          return (
            <li key={s.product.id}>
              <Link
                href={`/product/${s.product.slug}`}
                scroll={false}
                replace
                aria-current={active ? "true" : undefined}
                aria-label={`${s.member.color}${out ? ", tijdelijk uitverkocht" : ""}`}
                title={s.member.color}
                className={`relative grid h-12 w-12 place-items-center rounded-full border-2 transition-colors ${active ? "border-selected" : "border-transparent hover:border-edge"}`}
              >
                <span className="h-9 w-9 rounded-full border border-black/15" style={{ background: s.member.hex }} />
                {out && <span aria-hidden className="absolute h-0.5 w-10 rotate-45 bg-ink/50" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
