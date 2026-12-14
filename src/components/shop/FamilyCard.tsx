// Kaart van een product in een categorie: foto, naam, kleurrondjes en de laagste prijs. De hele kaart is één link.
import Image from "next/image";
import Link from "next/link";
import type { FamilyView } from "@/lib/catalog";
import { PriceLine } from "./Price";
import { Heading } from "@/components/Heading";

export function Swatches({ colors, max = 7, size = "h-5 w-5" }: { colors: { hex: string; color: string }[]; max?: number; size?: string }) {
  const shown = colors.filter((c) => c.hex).slice(0, max);
  if (shown.length < 2) return null;
  const rest = colors.length - shown.length;
  return (
    <p className="flex items-center gap-1.5" aria-label={`${colors.length} kleuren`}>
      {shown.map((c) => (
        <span key={c.color} title={c.color} className={`${size} rounded-full border border-black/15`} style={{ background: c.hex }} />
      ))}
      {rest > 0 && <span className="text-sm text-muted">+{rest}</span>}
    </p>
  );
}

export function FamilyCard({ view, priority = false }: { view: FamilyView; priority?: boolean }) {
  const img = view.lead.images[0];
  const colors = view.swatches.map((s) => s.member);
  const status = !view.inStock ? "Tijdelijk uitverkocht" : view.lead.stockStatus === "onbackorder" ? "Pre-order" : null;
  return (
    <Link href={`/product/${view.lead.slug}`} className="group block">
      <div className="card-zoom relative aspect-[4/5] overflow-hidden rounded-2xl bg-sand">
        {img && (
          <Image
            src={img.src}
            alt={view.family.title}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            priority={priority}
            className="object-cover"
          />
        )}
        {status && <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-sm font-semibold">{status}</span>}
      </div>
      <div className="mt-3 grid gap-1.5">
        <Swatches colors={colors} />
        <Heading as="h3" className="font-display text-xl leading-snug">{view.family.title}</Heading>
        <PriceLine cents={view.priceFromCents} from={view.swatches.some((s) => s.product.variations.length > 1) || view.swatches.length > 1} />
      </div>
    </Link>
  );
}
