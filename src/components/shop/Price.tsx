import { formatEur, formatSrd, formatUsd, usdCentsToEur, usdCentsToSrd } from "@/lib/money";

/** Prijs in USD met SRD erachter, voor kaarten en lijsten. */
export function PriceLine({ cents, from = false, className = "" }: { cents: number; from?: boolean; className?: string }) {
  return (
    <p className={`tabular-nums ${className}`}>
      {from && <span className="text-muted">Vanaf </span>}
      <span className="font-bold">{formatUsd(cents)}</span>
      <span className="text-muted"> · {formatSrd(usdCentsToSrd(cents))}</span>
    </p>
  );
}

/** Grote prijs op de productpagina: USD groot, SRD en EUR eronder. */
export function PriceBlock({ cents, regularCents }: { cents: number; regularCents?: number | null }) {
  const sale = regularCents != null && regularCents > cents;
  return (
    <div className="tabular-nums">
      <p className="flex items-baseline gap-3">
        <span className="font-display text-[2rem] leading-none">{formatUsd(cents)}</span>
        {sale && <span className="text-lg text-muted line-through">{formatUsd(regularCents)}</span>}
      </p>
      <p className="mt-1.5 text-muted">
        {formatSrd(usdCentsToSrd(cents))} of {formatEur(usdCentsToEur(cents))}
      </p>
    </div>
  );
}
