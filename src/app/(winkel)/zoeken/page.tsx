// Zoekresultaten (Paper, "Zoekresultaten"). Alleen hier komt de zoekterm uit het adres; de rest van de pagina is vast.
import type { Metadata } from "next";
import { Suspense } from "react";
import { Raster } from "@/components/categorie/Raster";
import { Heading } from "@/components/Heading";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { ZoekVeld } from "@/components/ui/ZoekVeld";
import { ZoekTeller } from "@/components/zoeken/ZoekTeller";
import { Zoekvoorstel } from "@/components/zoeken/Zoekvoorstel";
import { zoekCategorieen, zoekKaarten } from "@/lib/view/zoekbron";

export const metadata: Metadata = { title: "Zoeken", robots: { index: false, follow: true } };

async function Resultaten({ searchParams }: Pick<PageProps<"/zoeken">, "searchParams">) {
  const { q } = await searchParams;
  const vraag = (typeof q === "string" ? q : "").slice(0, 80).trim();
  const kaarten = vraag ? await zoekKaarten(vraag) : [];
  return (
    <>
      {vraag && <ZoekTeller vraag={vraag} resultaten={kaarten.length} />}
      <ZoekVeld key={vraag} id="zoek-pagina" beginTekst={vraag} className="md:max-w-160" />
      <Heading as="h1" ruim className="letter-sectie mt-6">
        {vraag ? `Resultaten voor “${vraag}”` : "Zoeken"}
      </Heading>
      {kaarten.length > 0 && <p className="text-tekst mt-2 text-muted">{kaarten.length === 1 ? "1 product" : `${kaarten.length} producten`}</p>}
      <div className="mt-6 md:mt-8">{kaarten.length > 0 ? <Raster producten={kaarten} label="Zoekresultaten" /> : <Zoekvoorstel bron={{ producten: [], categorieen: await zoekCategorieen() }} tekst={vraag} />}</div>
    </>
  );
}

export default function Zoeken({ searchParams }: PageProps<"/zoeken">) {
  return (
    <div className="inhoud">
      <Kruimelregel pagina="Zoekresultaten" />
      <div className="pt-2 md:pt-6">
        <Suspense fallback={<ZoekVeld id="zoek-pagina" className="md:max-w-160" />}>
          <Resultaten searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
