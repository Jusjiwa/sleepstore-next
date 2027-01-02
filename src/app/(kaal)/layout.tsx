// Zone (kaal): de pagina voor iemand anders die betaalt. Alleen het logo en hoe je ons bereikt: geen menu, geen winkelmand
// en NOOIT een meetscript.
import { BetalerKop, BetalerVoet } from "@/components/betalen/BetalerKader";
import { BASIS_VERBORGEN, Document, VENSTER } from "@/components/layout/Document";

export const metadata = BASIS_VERBORGEN;
export const viewport = VENSTER;

export default function KaalLayout({ children }: LayoutProps<"/">) {
  return (
    <Document>
      <BetalerKop />
      <main id="inhoud" className="flex-1">
        {children}
      </main>
      <BetalerVoet />
    </Document>
  );
}
