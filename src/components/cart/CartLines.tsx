"use client";
// Productregels van de winkelmand. Gedeeld door de winkelmandpopup (aanpasbaar) en de checkout (alleen lezen).
import Image from "next/image";
import Link from "next/link";
import { MAX_QTY_PER_LINE, lineKey, type CartLine } from "@/lib/cart";
import { cart } from "@/lib/cart-store";
import { formatSrd, formatUsd, usdCentsToSrd } from "@/lib/money";
import { MinusIcon, PlusIcon } from "../Icons";

export function CartThumb({ src, className }: { src: string | null; className: string }) {
  return <div className={`relative shrink-0 overflow-hidden rounded-xl bg-sand ${className}`}>{src && <Image src={src} alt="" fill sizes="96px" className="object-cover" />}</div>;
}

export function CartLines({ lines, editable, onNavigate }: { lines: CartLine[]; editable: boolean; onNavigate?: () => void }) {
  return (
    <ul className="divide-y divide-line">
      {lines.map((line) => {
        const cents = line.priceCents * line.qty;
        const key = lineKey(line);
        return (
          <li key={key} className="flex gap-4 py-4">
            <CartThumb src={line.image} className="h-20 w-20 sm:h-24 sm:w-24" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0">
                  <Link href={line.href} onClick={onNavigate} className="block font-bold leading-snug hover:underline">
                    {line.name}
                  </Link>
                  <span className="block text-muted">
                    {line.variant}
                    {!editable && ` · ${line.qty} ${line.qty === 1 ? "stuk" : "stuks"}`}
                  </span>
                </p>
                <p className="shrink-0 text-right font-bold leading-tight tabular-nums">
                  {formatUsd(cents)}
                  <span className="block font-normal text-muted">{formatSrd(usdCentsToSrd(cents))}</span>
                </p>
              </div>
              {editable && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center rounded-full border border-edge">
                    <button type="button" onClick={() => cart.setQty(key, line.qty - 1)} aria-label={line.qty === 1 ? `${line.name} verwijderen` : `Eén ${line.name} minder`} className="grid h-12 w-12 place-items-center rounded-full">
                      <MinusIcon className="h-4 w-4" />
                    </button>
                    <span aria-live="polite" aria-label={`Aantal ${line.qty}`} className="w-8 text-center text-lg font-bold">
                      {line.qty}
                    </span>
                    <button type="button" onClick={() => cart.setQty(key, line.qty + 1)} disabled={line.qty >= MAX_QTY_PER_LINE} aria-label={`Eén ${line.name} meer`} className="grid h-12 w-12 place-items-center rounded-full disabled:opacity-30">
                      <PlusIcon className="h-4 w-4" />
                    </button>
                  </div>
                  <button type="button" onClick={() => cart.setQty(key, 0)} className="flex h-11 items-center px-2 text-muted underline hover:text-ink">
                    Verwijderen<span className="sr-only">: {line.name}</span>
                  </button>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
