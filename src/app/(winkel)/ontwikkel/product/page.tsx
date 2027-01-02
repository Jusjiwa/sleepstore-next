// Controlepagina: alle onderdelen van de productpagina, met voorbeelddata uit Paper.
import type { Metadata } from "next";
import { Filmblok } from "@/components/blokken/Filmblok";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { Vragenblok } from "@/components/blokken/Vragenblok";
import { BekijkOok, Hulpblok, Productkaartje, Specificaties, Uitklappers, Verhaalblok } from "@/components/product/onder";
import { ProductBovenkant } from "@/components/product/ProductBovenkant";
import { ProductPunten } from "@/components/product/ProductPunten";
import { HotspotExplainer } from "@/components/shop/HotspotExplainer";
import { EXTRAS } from "@/config/extras";
import { PARTNER } from "@/lib/view/home";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";
import type { IcoonNaam } from "@/lib/view/types";
import { COMBINEER, GIFT, JERSEY, JERSEY_SPECIFICATIES, JERSEY_VERHAAL, JERSEY_VRAGEN, KAARTJES, LAKENSET, MEMORY_FOAM, MEMORY_FOAM_FILM, SIERKUSSEN, UITVERKOCHT } from "@/lib/view/voorbeelden";
import { HOMEPAGE_VRAGEN } from "@/lib/view/vragen";
import { alleenDemo, Deel, OnderdelenKop } from "../delen";
import { Balk, Seintjes } from "./toestanden";

export const metadata: Metadata = { title: "Onderdelen product", robots: { index: false, follow: false } };

const ICONEN: IcoonNaam[] = ["houding", "lagen", "wind", "hoogte", "wolk", "bloem", "veer", "sneeuw", "hart", "pakket", "maat", "rekt", "kroon", "cadeau", "biljet", "datum"];
const kijkje = EXTRAS["cryotex-cooling-pillow"].hotspots!;

export default function OntwikkelProduct() {
  alleenDemo();
  return (
    <>
      <OnderdelenKop titel="Productpagina" />
      <Deel titel="Kussen: aantal met korting, film in de galerij">
        <ProductBovenkant {...MEMORY_FOAM} film={MEMORY_FOAM_FILM} balk={false}>
          <Hulpblok onderwerp={MEMORY_FOAM.product.onderwerp} />
          <Uitklappers
            items={[
              { titel: "Specificaties", inhoud: <Specificaties regels={[{ naam: "Maat", waarde: "50 × 70 cm" }, { naam: "Hoogte", waarde: "Ongeveer 20 cm" }]} /> },
              { titel: "Recensies", inhoud: <p>Dezelfde recensies als in het blok hieronder.</p> },
            ]}
          />
          <div className="mt-8">
            <Productkaartje product={COMBINEER} as="h2" />
          </div>
        </ProductBovenkant>
      </Deel>
      <Deel titel="Hoeslaken: kleurbolletjes, maatlijst met maathulp, alle foto's">
        <ProductBovenkant {...JERSEY} alleFotos balk={false}>
          <Hulpblok onderwerp={JERSEY.product.onderwerp} />
          <Uitklappers eersteOpen items={[{ titel: "Specificaties", inhoud: <Specificaties regels={JERSEY_SPECIFICATIES} /> }]} />
        </ProductBovenkant>
      </Deel>
      <Deel titel="Lakenset: fototegels met naam">
        <ProductBovenkant {...LAKENSET} balk={false} />
      </Deel>
      <Deel titel="Sierkussen: fototegels en vulling">
        <ProductBovenkant {...SIERKUSSEN} alleFotos balk={false} />
      </Deel>
      <Deel titel="Gift voucher: waarde">
        <ProductBovenkant {...GIFT} alleFotos balk={false} />
      </Deel>
      <Deel titel="Helemaal uitverkocht">
        <ProductBovenkant {...UITVERKOCHT} balk={false} />
      </Deel>
      <Deel titel="Seintje">
        <Seintjes />
      </Deel>
      <Deel titel="Iconen voor de productpunten">
        <ProductPunten punten={ICONEN.map((icoon) => ({ icoon, tekst: icoon }))} />
      </Deel>
      <Deel titel="Vaste bestelbalk">
        <Balk />
      </Deel>
      <HotspotExplainer {...kijkje} />
      <Verhaalblok delen={JERSEY_VERHAAL} />
      <Filmblok {...PARTNER} demo />
      <Recensieblok recensies={HOMEPAGE_RECENSIES} />
      <Vragenblok vragen={[...JERSEY_VRAGEN, ...HOMEPAGE_VRAGEN.slice(0, 2)]} />
      <BekijkOok producten={KAARTJES} />
    </>
  );
}
