// Homepage (Paper, pagina "1 Homepage", NU GELDIG). Volledig statisch; prijzen en voorraad komen uit de catalogus.
import { Filmblok } from "@/components/blokken/Filmblok";
import { Hero } from "@/components/blokken/Hero";
import { KaartenRij } from "@/components/blokken/KaartenRij";
import { Productblok } from "@/components/blokken/Productblok";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { UspRij } from "@/components/blokken/UspRij";
import { Vragenblok } from "@/components/blokken/Vragenblok";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { JsonLd } from "@/components/JsonLd";
import { homepageVragen, vragenVoor } from "@/content/vragen";
import { IS_DEMO } from "@/lib/flags";
import { heroOpVoorraad } from "@/lib/server/hero";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { homepageBlokken, metadataVan, PAGINAS } from "@/lib/seo";
import { heroVoor, LAKENSETS_BLOK, PARTNER, SIERKUSSENS_BLOK, SLAAPKAMER_TEGELS } from "@/lib/view/home";
import { LINKS } from "@/lib/view/links";
import { productrijen } from "@/lib/view/producten";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";

export const metadata = metadataVan(PAGINAS.home);

export default async function Home() {
  const [{ hoofdkussens, sierkussens, lakensets }, kosten, opVoorraad] = await Promise.all([productrijen(), bezorgen(), heroOpVoorraad()]);
  return (
    <>
      <JsonLd blokken={homepageBlokken(undefined, kosten.kostenUsdCents)} />
      <Hero {...heroVoor(opVoorraad)} />
      <UspRij />
      <Productblok titel="Nieuwe hoofdkussens" kleur="dcb" producten={hoofdkussens} shop={{ tekst: "Shop hoofdkussens", href: LINKS.hoofdkussens }} />
      {/* Leeg op de echte winkel zolang de sierkussens niet in WooCommerce staan; een leeg blok verdwijnt vanzelf. */}
      <Productblok {...SIERKUSSENS_BLOK} kleur="ginger" producten={sierkussens} naamregels={2} shop={{ tekst: "Shop sierkussens", href: LINKS.sierkussens }} />
      <Productblok {...LAKENSETS_BLOK} kleur="mallard" producten={lakensets} naamregels={3} shop={{ tekst: "Shop lakensets", href: LINKS.lakensets }} />
      <KaartenRij titel={"Meer voor\nje slaapkamer"} tegels={SLAAPKAMER_TEGELS} shop={{ tekst: "Shop beddengoed", href: LINKS.hoeslakens }} />
      <Filmblok {...PARTNER} demo={IS_DEMO} />
      <Recensieblok recensies={HOMEPAGE_RECENSIES} />
      <Winkelblok />
      <Vragenblok vragen={vragenVoor(homepageVragen(kosten), IS_DEMO)} />
    </>
  );
}
