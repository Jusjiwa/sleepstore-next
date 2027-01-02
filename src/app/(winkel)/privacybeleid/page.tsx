// Privacybeleid, goedgekeurd door de eigenaar op 2 januari 2027. Zelfde opzet als de algemene voorwaarden.
import { JsonLd } from "@/components/JsonLd";
import { Artikelen } from "@/components/paginas/Artikelen";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { PRIVACY_BIJGEWERKT, PRIVACY_KOP, PRIVACYBELEID } from "@/content/privacybeleid";
import { kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS } from "@/lib/seo";

export const metadata = metadataVan(PAGINAS.privacy);

export default function Privacybeleid() {
  return (
    <div className="inhoud">
      <JsonLd blokken={[kruimelpad(kruimelsVoorPagina(PRIVACY_KOP, PAGINAS.privacy.pad))]} />
      <Kruimelregel pagina={PRIVACY_KOP} />
      <div className="grid gap-6 pt-2 md:gap-10 md:pt-10">
        <PaginaKop titel={PRIVACY_KOP} />
        <Artikelen artikelen={PRIVACYBELEID} bijgewerkt={PRIVACY_BIJGEWERKT} />
      </div>
    </div>
  );
}
