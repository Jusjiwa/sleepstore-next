"use client";
import { hupje } from "@/lib/beweging";
import { countItems } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { MandjeIcon } from "../Icons";

export function CartButton({ className = "" }: { className?: string }) {
  const { lines } = useCart();
  const aantal = countItems(lines);
  return (
    <button
      type="button"
      {...hupje}
      onClick={cart.open}
      aria-label={aantal ? `Winkelmand openen, ${aantal} ${aantal === 1 ? "artikel" : "artikelen"}` : "Winkelmand openen"}
      className={`mandje indruk relative grid size-11 place-items-center rounded-full focus-visible:rounded-full ${className}`}
    >
      <MandjeIcon />
      {aantal > 0 && (
        <span aria-hidden="true" className="absolute right-0.5 top-0.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-ink px-1 text-teller font-bold tabular-nums text-white">
          {aantal}
        </span>
      )}
    </button>
  );
}
