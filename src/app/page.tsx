// Homepage (Paper, pagina "1 Homepage", NU GELDIG). Volledig statisch; prijzen en voorraad komen uit de catalogus.
import type { Metadata } from "next";
import { Filmblok } from "@/components/blokken/Filmblok";
import { Hero } from "@/components/blokken/Hero";
import { KaartenRij } from "@/components/blokken/KaartenRij";
import { Productblok } from "@/components/blokken/Productblok";
import { Recensieblok } from "@/components/blokken/Recensieblok";
import { UspRij } from "@/components/blokken/UspRij";
import { Vragenblok } from "@/components/blokken/Vragenblok";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { IS_DEMO } from "@/lib/flags";
import { HERO, LAKENSETS_BLOK, PARTNER, SIERKUSSENS_BLOK, SLAAPKAMER_TEGELS } from "@/lib/view/home";
import { LINKS } from "@/lib/view/links";
import { hoofdkussens, lakensets, sierkussens } from "@/lib/view/producten";
import { HOMEPAGE_RECENSIES } from "@/lib/view/recensies";
import { HOMEPAGE_VRAGEN, vragenVoor } from "@/lib/view/vragen";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [kussens, sets] = await Promise.all([hoofdkussens(), lakensets()]);
  const sier = sierkussens();
  return (
    <>
      {/* PLEK VOOR JSON-LD: hier komt het onderdeel uit src/lib/seo voor de homepage (Organization, LocalBusiness,
          WebSite). Geen recensies, geen sterren en geen vragen in die data. */}
      <Hero {...HERO} />
      <UspRij />
      <Productblok titel="Nieuwe hoofdkussens" kleur="dcb" producten={kussens} shop={{ tekst: "Shop hoofdkussens", href: LINKS.hoofdkussens }} />
      {/* Leeg op de echte winkel zolang de sierkussens niet in WooCommerce staan. */}
      {sier.length > 0 && <Productblok {...SIERKUSSENS_BLOK} kleur="ginger" producten={sier} naamregels={2} shop={{ tekst: "Shop sierkussens", href: LINKS.sierkussens }} />}
      <Productblok {...LAKENSETS_BLOK} kleur="mallard" producten={sets} naamregels={3} shop={{ tekst: "Shop lakensets", href: LINKS.lakensets }} />
      <KaartenRij titel={"Meer voor\nje slaapkamer"} tegels={SLAAPKAMER_TEGELS} shop={{ tekst: "Shop beddengoed", href: LINKS.hoeslakens }} />
      <Filmblok {...PARTNER} demo={IS_DEMO} />
      <Recensieblok recensies={HOMEPAGE_RECENSIES} />
      <Winkelblok />
      <Vragenblok vragen={vragenVoor(HOMEPAGE_VRAGEN, IS_DEMO)} />
    </>
  );
}
