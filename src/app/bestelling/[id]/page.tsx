import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderNotFound, PaymentScreen } from "@/components/PaymentScreen";
import { getOrderSummary } from "@/lib/server/order-view";

// Nooit indexeren: de pagina is alleen voor de klant die de link met ordersleutel heeft.
export const metadata: Metadata = { title: "Je bestelling", robots: { index: false, follow: false } };

async function Order({ params, searchParams }: Pick<PageProps<"/bestelling/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const { key } = await searchParams;
  const order = typeof key === "string" && /^\d{1,12}$/.test(id) ? await getOrderSummary(id, key) : null;
  return order ? <PaymentScreen order={order} /> : <OrderNotFound />;
}

export default function OrderPage({ params, searchParams }: PageProps<"/bestelling/[id]">) {
  return (
    <Suspense fallback={<p className="shell min-h-[70dvh] py-24 text-center text-lg text-muted">Je bestelling wordt geladen.</p>}>
      <Order params={params} searchParams={searchParams} />
    </Suspense>
  );
}
