import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/cart/CheckoutForm";
import { checkoutInfo } from "@/lib/server/checkout";

// De checkout is een functionele pagina en hoort niet in zoekresultaten.
export const metadata: Metadata = { title: "Afrekenen", robots: { index: false, follow: false } };

async function Checkout() {
  return <CheckoutForm info={await checkoutInfo()} />;
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="shell min-h-[70dvh] py-24 text-center text-lg text-muted">Afrekenen wordt geladen.</p>}>
      <Checkout />
    </Suspense>
  );
}
