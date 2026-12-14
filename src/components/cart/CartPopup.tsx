"use client";
// Winkelmandpopup: gecentreerd op desktop, volledig scherm op mobiel. Native <dialog>.
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { countItems, subtotalCents } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { allCurrencies, formatEur, formatSrd, formatUsd } from "@/lib/money";
import { CloseIcon } from "../Icons";
import { CartLines } from "./CartLines";

export function CartPopup({ demo }: { demo: boolean }) {
  const { lines, open } = useCart();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const totals = allCurrencies(subtotalCents(lines));
  const count = countItems(lines);

  const checkout = () => {
    cart.close();
    router.push("/afrekenen");
  };

  return (
    <dialog ref={dialog} className="popup" aria-labelledby="cart-title" onClose={(e) => e.target === dialog.current && cart.close()} onClick={(e) => e.target === dialog.current && cart.close()}>
      <header className="flex shrink-0 items-center justify-between border-b border-line py-3 pl-5 pr-3 sm:pl-6">
        <h2 id="cart-title" className="text-2xl">
          Je winkelmand{count > 0 && <span className="ml-2 font-sans text-base text-muted">{count === 1 ? "1 artikel" : `${count} artikelen`}</span>}
        </h2>
        <button type="button" onClick={cart.close} aria-label="Sluiten en verder winkelen" className="grid h-12 w-12 place-items-center rounded-full border border-edge hover:border-ink">
          <CloseIcon className="h-6 w-6" />
        </button>
      </header>

      {lines.length === 0 ? (
        <div className="px-5 py-16 text-center">
          <p className="font-display text-xl">Je winkelmand is leeg.</p>
          <button type="button" onClick={cart.close} className="btn-outline mt-6 h-14 px-8 font-semibold">
            Verder winkelen
          </button>
        </div>
      ) : (
        <>
          <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 sm:px-6">
            {demo && <p className="mt-4 rounded-xl bg-sand px-4 py-3">Demo: je kunt alles proberen. Er wordt geen echte bestelling geplaatst.</p>}
            <CartLines lines={lines} editable onNavigate={cart.close} />
          </div>
          <footer className="shrink-0 border-t border-line px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
            <dl className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 tabular-nums" aria-live="polite">
              <dt className="text-xl font-bold">Totaal</dt>
              <dd className="text-right text-xl font-bold">{formatUsd(totals.usdCents, true)}</dd>
              <dt className="text-muted">Omgerekend</dt>
              <dd className="text-right text-muted">
                {formatSrd(totals.srd)} of {formatEur(totals.eur)}
              </dd>
            </dl>
            <p className="mt-1 text-muted">Ophalen of bezorgen kies je bij het afrekenen.</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" onClick={cart.close} className="btn-outline h-14 px-3 font-semibold">
                Verder winkelen
              </button>
              <button type="button" onClick={checkout} className="btn-cta h-14 px-3">
                Afrekenen
              </button>
            </div>
          </footer>
        </>
      )}
    </dialog>
  );
}
