// Kop, inhoud, voet en winkelmand: het gewone kader van (winkel) en (prive). Geen meetscripts: die horen alleen in
// src/app/(winkel)/layout.tsx.
import { Suspense, type ReactNode } from "react";
import { Koers } from "@/lib/catalog/Koers";
import { koersVoorWeergave } from "@/lib/server/winkelbedragen";
import { LazyCart } from "../cart/LazyCart";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { Uittekenen } from "./Uittekenen";

// De koers is een minuut bewaard en voor iedereen gelijk, dus de pagina's blijven vooraf gebouwd. <Koers> staat om alles heen:
// zo rekenen de onderdelen in de browser met dezelfde koers als de server.
export const Kader = async ({ logoVooraf, children }: { /** Mag het logo de homepage vooraf laden? */ logoVooraf?: boolean; children: ReactNode }) => (
  <Koers koers={await koersVoorWeergave()}>
    <a href="#inhoud" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
      Naar de inhoud
    </a>
    <Header logoVooraf={logoVooraf} />
    {/* De ruimte onder de laatste sectie hoort bij de pagina, niet bij de footer. */}
    <main id="inhoud" className="flex-1 pb-(--sectie)">
      {children}
    </main>
    <Footer logoVooraf={logoVooraf} />
    <Suspense fallback={null}>
      <LazyCart />
      <Uittekenen />
    </Suspense>
  </Koers>
);
