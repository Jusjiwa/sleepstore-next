import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BetaalPagina } from "@/components/betalen/BetaalPagina";
import { NietGevonden } from "@/components/betalen/Betaalscherm";
import { winkel } from "@/lib/catalog";
import { getPaymentPage } from "@/lib/server/payment";
import { bestelregels } from "@/lib/view/bestelregels";

// Nooit indexeren: de pagina is alleen voor de klant die de link met de sleutel heeft.
export const metadata: Metadata = { title: "Je bestelling", robots: { index: false, follow: false } };

async function Bestelling({ params, searchParams }: Pick<PageProps<"/bestelling/[id]">, "params" | "searchParams">) {
  await connection(); // altijd vers, nooit een bewaarde bestelling
  const r = await getPaymentPage((await params).id, await searchParams);
  if (r.status !== "ok") return <NietGevonden storing={r.status === "unavailable"} />;
  // Zonder catalogus nog steeds een betaalscherm, met de namen uit de bestelling.
  const producten = await winkel().catch(() => []);
  return <BetaalPagina view={r.view} access={r.access} currency={r.currency} signedIn={r.signedIn} regels={bestelregels(producten, r.view.lines)} />;
}

export default function Bestelpagina({ params, searchParams }: PageProps<"/bestelling/[id]">) {
  return (
    <Suspense fallback={<p role="status" className="inhoud letter-tekst min-h-[70dvh] pt-6 text-muted md:pt-10">Even geduld</p>}>
      <Bestelling params={params} searchParams={searchParams} />
    </Suspense>
  );
}
