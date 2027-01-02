// Gedeeld door de controlepagina's. Ze bestaan alleen in de demo; in productie zijn ze er niet.
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Heading } from "@/components/Heading";
import { IS_DEMO } from "@/lib/flags";

export const alleenDemo = () => {
  if (!IS_DEMO || process.env.VERCEL_ENV === "production") notFound();
};

const PAGINAS = [
  ["", "Algemeen"],
  ["/hero", "Hero, kussen op voorraad"],
  ["/product", "Product"],
  ["/categorie", "Categorie"],
  ["/winkelmand", "Winkelmand en zoeken"],
  ["/afrekenen", "Afrekenen en betalen"],
  ["/account", "Mijn account"],
];

export const OnderdelenKop = ({ titel }: { titel: string }) => (
  <div className="inhoud pt-6">
    <nav aria-label="Controlepagina's" className="letter-klein flex flex-wrap gap-x-4">
      {PAGINAS.map(([pad, naam]) => (
        <Link key={pad} href={`/ontwikkel${pad}`} className="streep inline-flex min-h-11 items-center text-muted">
          {naam}
        </Link>
      ))}
    </nav>
    <Heading as="h1" className="letter-sectie pt-4">
      {titel}
    </Heading>
  </div>
);

export const Deel = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <section className="inhoud sectie">
    <Heading className="letter-titel mb-6 border-b border-line pb-2">{titel}</Heading>
    {children}
  </section>
);

export const Toestand = ({ naam, children, className = "" }: { naam: string; children: ReactNode; className?: string }) => (
  <div className={`grid min-w-0 content-start justify-items-start gap-2 ${className}`}>
    {children}
    <p className="letter-klein text-muted">{naam}</p>
  </div>
);
/** Een onderdeel op volle breedte met zijn naam erboven. */
export const Vak = ({ naam, children, className = "" }: { naam: string; children: ReactNode; className?: string }) => (
  <div className={`min-w-0 ${className}`}>
    <p className="letter-klein mb-3 text-muted">{naam}</p>
    {children}
  </div>
);
