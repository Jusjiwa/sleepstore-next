"use client";
import type { ReactNode } from "react";
import { useCart } from "@/lib/cart-store";

/** Verbergt een aanbeveling zodra een variant van dat product in de winkelmand ligt, ook in een andere kleur of maat (overdracht 7.1). */
export function NietInMand({ nummers = [], als: Als = "li", className, children }: { nummers?: number[]; als?: "li" | "div"; className?: string; children: ReactNode }) {
  const { lines } = useCart();
  return (
    <Als hidden={lines.some((l) => nummers.includes(l.productId))} className={className}>
      {children}
    </Als>
  );
}
