import { formatEur, formatSrd, formatUsd, usdCentsToEur, usdCentsToSrd } from "@/lib/money";

/** Prijs voor kaarten en lijsten, rustig en niet vet (eigenaar, 14 december): "Vanaf $53 of SRD 2.067". */
export function PriceLine({ cents, from = false, strike, className = "" }: { cents: number; from?: boolean; /** Doorgehaalde normale prijs bij een aanbieding. */ strike?: string; className?: string }) {
  return (
    <p className={`tabular-nums ${className}`}>
      {from ? "Vanaf " : ""}
      {strike && <><s className="text-muted">{strike}</s> </>}
      {formatUsd(cents)}
      <span className="text-muted"> of {formatSrd(usdCentsToSrd(cents))}</span>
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
