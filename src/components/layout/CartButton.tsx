"use client";
import { countItems } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { BagIcon } from "../Icons";

export function CartButton() {
  const { lines } = useCart();
  const count = countItems(lines);
  return (
    <button
      type="button"
      onClick={cart.open}
      aria-label={count ? `Winkelmand openen, ${count} ${count === 1 ? "artikel" : "artikelen"}` : "Winkelmand openen"}
      className="relative grid h-11 w-11 place-items-center rounded-full hover:bg-sand"
    >
      <BagIcon className="h-6 w-6" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-action px-1 text-xs font-bold text-ink">
          {count}
        </span>
      )}
    </button>
  );
}
