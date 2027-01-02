// Alle vragen (Paper, pagina "6 Contact", "Veelgestelde vragen", NU GELDIG). De footer linkt naar de ankers per groep.
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { Heading } from "@/components/Heading";
import { Contactregels } from "@/components/paginas/Contactlijst";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { AlleVragen } from "@/components/ui/Vragen";
import { CONTACTRIJEN } from "@/lib/view/contact";
import { metadataVan, PAGINAS } from "@/lib/view/paginas";
import { VRAGENPAGINA_KOP, vragenpagina } from "@/lib/view/vragenpagina";

export const metadata = metadataVan(PAGINAS.vragen);

export default function VeelgesteldeVragen() {
  return (
    <>
      {/* PLEK VOOR JSON-LD uit src/lib/seo: alleen BreadcrumbList, geen vragen in die data. */}
      <div className="inhoud">
        <Kruimelregel pagina={VRAGENPAGINA_KOP.titel} />
        <div className="grid gap-10 pt-2 md:pt-10 kop:grid-cols-[420px_1fr] kop:gap-16">
          <div className="grid content-start gap-4">
            <PaginaKop {...VRAGENPAGINA_KOP} />
            <Contactregels rijen={CONTACTRIJEN.slice(0, 3)} />
          </div>
          <div className="grid gap-10">
            {vragenpagina().map(({ id, kop, vragen }, i) => (
              <section key={id} id={id} className="grid scroll-mt-28 gap-4">
                <Heading className="letter-titel">{kop}</Heading>
                <AlleVragen vragen={vragen} vorm="compact" eersteOpen={i === 0} />
              </section>
            ))}
          </div>
        </div>
      </div>
      <Winkelblok />
    </>
  );
}
