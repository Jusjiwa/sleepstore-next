// Algemene voorwaarden (Paper, pagina "6 Contact", "Algemene voorwaarden", NU GELDIG).
import { JsonLd } from "@/components/JsonLd";
import { Artikelen } from "@/components/paginas/Artikelen";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS } from "@/lib/seo";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { VOORWAARDEN_BIJGEWERKT, VOORWAARDEN_KOP, voorwaarden } from "@/content/voorwaarden";

export const metadata = metadataVan(PAGINAS.voorwaarden);

export default async function AlgemeneVoorwaarden() {
  const artikelen = voorwaarden(await bezorgen());
  return (
    <div className="inhoud">
      <JsonLd blokken={[kruimelpad(kruimelsVoorPagina(VOORWAARDEN_KOP, PAGINAS.voorwaarden.pad))]} />
      <Kruimelregel pagina={VOORWAARDEN_KOP} />
      <div className="grid gap-6 pt-2 md:gap-10 md:pt-10">
        <PaginaKop titel={VOORWAARDEN_KOP} />
        <Artikelen artikelen={artikelen} bijgewerkt={VOORWAARDEN_BIJGEWERKT} />
      </div>
    </div>
  );
}
