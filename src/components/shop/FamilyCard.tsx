// Kaart van een product: foto, naam, kleurrondjes en de laagste prijs. De hele kaart is één link.
// Werkt op de server en in de browser (de filters op de categoriepagina tekenen de kaarten opnieuw).
import Image from "next/image";
import Link from "next/link";
import type { FamilyView } from "@/lib/catalog";
import { toCard, type CardData } from "@/lib/catalog/card";
import { formatUsd } from "@/lib/money";
import { Heading } from "@/components/Heading";
import { PriceLine } from "./Price";

export function Swatches({ colors, max = 5, size = "h-5 w-5" }: { colors: { hex: string; name: string }[]; max?: number; size?: string }) {
  const shown = colors.filter((c) => c.hex).slice(0, max);
  if (shown.length < 2) return null;
  const rest = colors.length - shown.length;
  return (
    <p className="flex items-center gap-1.5" aria-label={`${colors.length} kleuren`}>
      {shown.map((c) => (
        <span key={c.name} title={c.name} className={`${size} rounded-full border border-black/15`} style={{ background: c.hex }} />
      ))}
      {rest > 0 && <span className="text-sm text-muted">+{rest}</span>}
    </p>
  );
}

/** `show`: index van de kleur die de kaart toont (foto en link), bijvoorbeeld de kleur waarop gefilterd is. */
export function ProductCard({ card, show = card.lead, priority = false }: { card: CardData; show?: number; priority?: boolean }) {
  const color = card.colors[show] ?? card.colors[0];
  const status = !card.inStock || !color.inStock ? "Tijdelijk uitverkocht" : card.preorder ? "Pre-order" : card.regularFromCents ? "Aanbieding" : card.isNew ? "Nieuw" : null;
  return (
    <Link href={color.href} className="group block">
      <div className="card-zoom relative aspect-[4/5] overflow-hidden rounded-2xl bg-sand">
        {color.image && <Image src={color.image} alt={color.name ? `${card.title} ${color.name}` : card.title} fill sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" priority={priority} className="object-cover" />}
        {status && <span className="absolute left-3 top-3 rounded-full bg-paper px-3 py-1 text-sm font-semibold">{status}</span>}
      </div>
      <div className="mt-3 grid gap-1.5">
        <Swatches colors={card.colors} />
        <Heading as="h3" className="font-display text-xl leading-snug">{card.title}</Heading>
        <PriceLine cents={card.priceFromCents} from={card.from} strike={card.regularFromCents ? formatUsd(card.regularFromCents) : undefined} />
      </div>
    </Link>
  );
}

export function FamilyCard({ view, priority = false }: { view: FamilyView; priority?: boolean }) {
  return <ProductCard card={toCard(view)} priority={priority} />;
}
