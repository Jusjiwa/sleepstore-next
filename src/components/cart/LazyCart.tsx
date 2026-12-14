"use client";
// Laadt de winkelmandpopup pas bij het eerste openen, zodat hij de eerste render niet vertraagt.
import dynamic from "next/dynamic";
import { useState } from "react";
import { useCart } from "@/lib/cart-store";

const CartPopup = dynamic(() => import("./CartPopup").then((m) => m.CartPopup), { ssr: false });

export function LazyCart({ demo }: { demo: boolean }) {
  const { open } = useCart();
  const [needed, setNeeded] = useState(false);
  if (open && !needed) setNeeded(true);
  return needed ? <CartPopup demo={demo} /> : null;
}
