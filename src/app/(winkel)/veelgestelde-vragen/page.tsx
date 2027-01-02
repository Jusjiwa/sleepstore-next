// Alle vragen (Paper, pagina "6 Contact", "Veelgestelde vragen", NU GELDIG). De footer linkt naar de ankers per groep.
import { JsonLd } from "@/components/JsonLd";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { Heading } from "@/components/Heading";
import { Contactregels } from "@/components/paginas/Contactlijst";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { AlleVragen } from "@/components/ui/Vragen";
import { CONTACTRIJEN } from "@/content/contact";
import { kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS } from "@/lib/seo";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { VRAGENPAGINA_KOP, vragenpagina } from "@/content/vragen";

export const metadata = metadataVan(PAGINAS.vragen);

export default async function VeelgesteldeVragen() {
  const groepen = vragenpagina(await bezorgen());
  return (
    <>
      <JsonLd blokken={[kruimelpad(kruimelsVoorPagina(VRAGENPAGINA_KOP.titel, PAGINAS.vragen.pad))]} />
      <div className="inhoud">
        <Kruimelregel pagina={VRAGENPAGINA_KOP.titel} />
        <div className="grid gap-10 pt-2 md:pt-10 kop:grid-cols-[420px_1fr] kop:gap-16">
          <div className="grid content-start gap-4">
            <PaginaKop {...VRAGENPAGINA_KOP} />
            <Contactregels rijen={CONTACTRIJEN.slice(0, 3)} />
          </div>
          <div className="grid gap-10">
            {groepen.map(({ id, kop, vragen }, i) => (
              <section key={id} id={id} className="grid scroll-mt-(--onder-kop) gap-4">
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
