// Contact (Paper, pagina "6 Contact", NU GELDIG). Volledig statisch.
import { JsonLd } from "@/components/JsonLd";
import { Winkelblok } from "@/components/blokken/Winkelblok";
import { Contactlijst } from "@/components/paginas/Contactlijst";
import { PaginaKop } from "@/components/paginas/PaginaKop";
import { Kruimelregel } from "@/components/ui/Kruimelregel";
import { CONTACT_KOP, CONTACTRIJEN } from "@/content/contact";
import { bezorgen } from "@/lib/server/winkelbedragen";
import { contactBlokken, kruimelpad, kruimelsVoorPagina, metadataVan, PAGINAS } from "@/lib/seo";

export const metadata = metadataVan(PAGINAS.contact);

export default async function Contact() {
  const { kostenUsdCents } = await bezorgen();
  return (
    <>
      <JsonLd blokken={[...contactBlokken(undefined, kostenUsdCents), kruimelpad(kruimelsVoorPagina(CONTACT_KOP.titel, PAGINAS.contact.pad))]} />
      <div className="inhoud">
        <Kruimelregel pagina={CONTACT_KOP.titel} />
        <div className="grid gap-6 pt-2 md:pt-10 kop:grid-cols-[420px_1fr] kop:gap-16">
          <PaginaKop {...CONTACT_KOP} />
          <Contactlijst rijen={CONTACTRIJEN} />
        </div>
      </div>
      <Winkelblok vooraan />
    </>
  );
}
