// Contact (Paper, pagina "6 Contact", NU GELDIG). Volledig statisch.
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { Contactlijst } from "@/components/paginas/Contactlijst";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { CONTACT_KOP, CONTACTRIJEN } from "@/lib/view/contact";
import { metadataVan, PAGINAS } from "@/lib/view/paginas";

export const metadata = metadataVan(PAGINAS.contact);

export default function Contact() {
  return (
    <>
      {/* PLEK VOOR JSON-LD uit src/lib/seo: BreadcrumbList en LocalBusiness. */}
      <div className="inhoud">
        <Kruimelregel pagina={CONTACT_KOP.titel} />
        <div className="grid gap-6 pt-2 md:pt-10 kop:grid-cols-[420px_1fr] kop:gap-16">
          <PaginaKop {...CONTACT_KOP} />
          <Contactlijst rijen={CONTACTRIJEN} />
        </div>
      </div>
      <Winkelblok />
    </>
  );
}
