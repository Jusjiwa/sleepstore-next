// Kop, inhoud, voet en winkelmand: het gewone kader van (winkel) en (prive). Geen meetscripts: die horen alleen in
// src/app/(winkel)/layout.tsx.
import { Suspense, type ReactNode } from "react";
import { LazyCart } from "../cart/LazyCart";
import { Footer } from "./Footer";
import { Header } from "./Header";

export const Kader = ({ children }: { children: ReactNode }) => (
  <>
    <a href="#inhoud" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-ink focus:px-4 focus:py-3 focus:text-white">
      Naar de inhoud
    </a>
    <Header />
    {/* De ruimte onder de laatste sectie hoort bij de pagina, niet bij de footer. */}
    <main id="inhoud" className="flex-1 pb-(--sectie)">
      {children}
    </main>
    <Footer />
    <Suspense fallback={null}>
      <LazyCart />
    </Suspense>
  </>
);
