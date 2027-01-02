// Alle recensies (Paper, pagina "11 Recensies"). Statisch: twaalf kaarten in de HTML, de rest na "Toon meer".
import { RecensieScore } from "@/components/blokken/RecensieScore";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { RecensieLijst } from "@/components/paginas/RecensieLijst";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { metadataVan, PAGINAS } from "@/lib/view/paginas";
import { RECENSIES } from "@/lib/view/recensies";

export const metadata = metadataVan(PAGINAS.recensies);

export default function Recensies() {
  return (
    <div className="inhoud">
      {/* PLEK VOOR JSON-LD uit src/lib/seo: alleen BreadcrumbList. Nooit cijfers, sterren of recensies in die data. */}
      <Kruimelregel pagina="Recensies" />
      <div className="grid gap-2 pt-2 pb-6 md:pt-10">
        <PaginaKop titel="Dit zeggen onze klanten" />
        <RecensieScore />
      </div>
      <RecensieLijst recensies={RECENSIES} />
    </div>
  );
}
