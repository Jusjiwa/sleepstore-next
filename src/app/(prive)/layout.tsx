// Zone (prive): zelfde kop, voet en winkelmand, maar NOOIT een meetscript. Hier staan klantgegevens en sleutels in het adres.
import { BASIS_VERBORGEN, Document, VENSTER } from "@/components/layout/Document";
import { Kader } from "@/components/layout/Kader";

export const metadata = BASIS_VERBORGEN;
export const viewport = VENSTER;

export default function PriveLayout({ children }: LayoutProps<"/">) {
  return (
    <Document>
      <Kader logoVooraf={false}>{children}</Kader>
    </Document>
  );
}
