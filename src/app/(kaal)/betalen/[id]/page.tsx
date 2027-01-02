// Voor iemand anders die betaalt. Nooit iets over de klant of de producten, en nooit een weg naar het betaalscherm van de klant.
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { BetalerPagina } from "@/components/betalen/BetaalPagina";
import { NietGevonden } from "@/components/betalen/Betaalscherm";
import { getPayerPage } from "@/lib/server/payment";

export const metadata: Metadata = { title: "Betalen", robots: { index: false, follow: false } };

async function Betalen({ params, searchParams }: Pick<PageProps<"/betalen/[id]">, "params" | "searchParams">) {
  await connection(); // altijd vers, nooit een bewaarde bestelling
  const r = await getPayerPage((await params).id, await searchParams);
  return r.status === "ok" ? <BetalerPagina view={r.view} access={r.access} /> : <NietGevonden storing={r.status === "unavailable"} metMenu={false} />;
}

export default function Betaalpagina({ params, searchParams }: PageProps<"/betalen/[id]">) {
  return (
    <Suspense fallback={<p role="status" className="inhoud letter-tekst min-h-[60dvh] pt-6 text-muted md:pt-10">Even geduld</p>}>
      <Betalen params={params} searchParams={searchParams} />
    </Suspense>
  );
}
