"use client";
// De winkelmand en "Toegevoegd", gekoppeld aan de echte mand. Opent de mand doordat er iets bij kwam, dan verschijnt
// eerst "Toegevoegd"; via het mandje in de kop of "Naar winkelmand" de hele mand.
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { CartLine } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import type { CardProduct } from "@/lib/view/types";
import { Toegevoegd } from "./Toegevoegd";
import { Winkelmand } from "./Winkelmand";

export function MandVenster({ nieuw, toegevoegd, naarMand, aanraders, ingelogd }: { nieuw: CartLine[]; toegevoegd: boolean; naarMand: () => void; aanraders?: CardProduct[]; ingelogd?: boolean }) {
  const { lines, open } = useCart();
  const router = useRouter();
  const dialoog = useRef<HTMLDialogElement>(null);
  const mandOpen = open && !toegevoegd;

  useEffect(() => {
    const el = dialoog.current;
    if (!el) return;
    if (mandOpen && !el.open) el.showModal();
    if (!mandOpen && el.open) el.close();
  }, [mandOpen]);

  return (
    <>
      <Toegevoegd open={open && toegevoegd} regels={nieuw} onMand={naarMand} onSluit={() => toegevoegd && cart.close()} />
      <dialog
        ref={dialoog}
        aria-labelledby="mand-titel"
        className="paneel mand"
        onClose={(e) => e.target === e.currentTarget && mandOpen && cart.close()}
        // Een klik ernaast sluit; een klik op een link ook, want dan gaat de klant naar een andere pagina.
        onClick={(e) => (e.target === e.currentTarget || (e.target as Element).closest("a[href^='/']")) && cart.close()}
      >
        <div className="h-full overflow-y-auto overscroll-contain md:max-h-[inherit]">
          <Winkelmand
            regels={lines}
            aanraders={aanraders}
            ingelogd={ingelogd}
            titelId="mand-titel"
            onAantal={cart.setQty}
            onSluit={cart.close}
            onAfrekenen={() => {
              cart.close();
              router.push("/afrekenen");
            }}
          />
        </div>
      </dialog>
    </>
  );
}
