// Alle recensies (Paper, pagina "11 Recensies"). Statisch: twaalf kaarten in de HTML, de rest na "Toon meer".
import { JsonLd } from "@/components/JsonLd";
import { RecensieScore } from "@/components/blokken/RecensieScore";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { RecensieLijst } from "@/components/paginas/RecensieLijst";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS } from "@/lib/seo";
import { RECENSIES } from "@/lib/view/recensies";

export const metadata = metadataVan(PAGINAS.recensies);

export default function Recensies() {
  return (
    <div className="inhoud">
      <JsonLd blokken={[kruimelpad(kruimelsVoorPagina("Recensies", PAGINAS.recensies.pad))]} />
      <Kruimelregel pagina="Recensies" />
      <div className="grid gap-2 pt-2 pb-6 md:pt-10">
        <PaginaKop titel="Dit zeggen onze klanten" />
        <RecensieScore />
      </div>
      <RecensieLijst recensies={RECENSIES} />
    </div>
  );
}
