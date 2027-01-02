// Controlepagina: alle onderdelen van de categoriepagina, met voorbeelddata uit Paper.
import type { Metadata } from "next";
import { Suspense } from "react";
import { CategorieKop } from "@/components/categorie/CategorieKop";
import { CategorieVragen } from "@/components/categorie/CategorieVragen";
import { FilterRaster } from "@/components/categorie/FilterRaster";
import { LegeLijst } from "@/components/categorie/LegeLijst";
import { Raster } from "@/components/categorie/Raster";
import { VergelijkRaster } from "@/components/categorie/Vergelijkkaart";
import { KnopLink } from "@/components/ui/Knop";
import { productrijen } from "@/lib/view/producten";
import { HOESLAKEN_FOTO, HOESLAKEN_STUKKEN, HOESLAKENS, JERSEY_VRAGEN, VERGELIJK } from "@/lib/view/voorbeelden";
import { alleenDemo, Deel, OnderdelenKop } from "../delen";

export const metadata: Metadata = { title: "Onderdelen categorie", robots: { index: false, follow: false } };

export default async function OntwikkelCategorie() {
  alleenDemo();
  const { lakensets, sierkussens } = await productrijen();
  return (
    <>
      <OnderdelenKop titel="Categoriepagina" />
      <div className="sectie">
        <CategorieKop titel="Hoeslakens" regel="Hoeslakens van jersey, percale en satijn, in de maten die je in Suriname nodig hebt." beeld={HOESLAKEN_FOTO} />
      </div>
      <div className="inhoud pt-6 md:pt-10">
        <Suspense fallback={<Raster producten={HOESLAKENS.producten.map((p) => p.product)} label="Hoeslakens" smal />}>
          <FilterRaster {...HOESLAKENS} />
        </Suspense>
      </div>
      <div className="sectie">
        <CategorieKop titel="Dekbedovertrekken" beeld={null} />
      </div>
      <Deel titel="Raster, drie lange namen">
        <Raster producten={lakensets} label="Lakensets" />
      </Deel>
      <Deel titel="Raster, acht producten">
        <Raster producten={sierkussens} label="Sierkussens" />
      </Deel>
      <Deel titel="Hoofdkussens: vergelijken">
        <VergelijkRaster kaarten={VERGELIJK} label="Hoofdkussens" />
      </Deel>
      <Deel titel="Lege lijst">
        <LegeLijst titel="Hier staat nu niets">
          <KnopLink href="/" soort="tweede">
            Naar home
          </KnopLink>
        </LegeLijst>
      </Deel>
      <CategorieVragen vragen={JERSEY_VRAGEN} stukken={HOESLAKEN_STUKKEN} />
    </>
  );
}
