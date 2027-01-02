// Algemene voorwaarden (Paper, pagina "6 Contact", "Algemene voorwaarden", NU GELDIG).
import { Artikelen } from "@/components/paginas/Artikelen";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { metadataVan, PAGINAS } from "@/lib/view/paginas";
import { VOORWAARDEN_BIJGEWERKT, VOORWAARDEN_KOP, voorwaarden } from "@/lib/view/voorwaarden";

export const metadata = metadataVan(PAGINAS.voorwaarden);

export default function AlgemeneVoorwaarden() {
  return (
    <div className="inhoud">
      {/* PLEK VOOR JSON-LD uit src/lib/seo: BreadcrumbList. */}
      <Kruimelregel pagina={VOORWAARDEN_KOP} />
      <div className="grid gap-6 pt-2 md:gap-10 md:pt-10">
        <PaginaKop titel={VOORWAARDEN_KOP} />
        <Artikelen artikelen={voorwaarden()} bijgewerkt={VOORWAARDEN_BIJGEWERKT} />
      </div>
    </div>
  );
}
