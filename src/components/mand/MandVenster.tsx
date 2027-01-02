"use client";
// De winkelmand en "Toegevoegd", gekoppeld aan de echte mand. Opent de mand doordat er iets bij kwam, dan verschijnt
// eerst "Toegevoegd"; via het mandje in de kop of "Naar winkelmand" de hele mand.
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { CartLine } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { meldGetoond } from "@/lib/reco";
import { useVeegDicht } from "../ui/useVeegDicht";
import { Toegevoegd } from "./Toegevoegd";
import { useMandinfo } from "./useMandinfo";
import { Winkelmand } from "./Winkelmand";

export function MandVenster({ nieuw, toegevoegd, naarMand }: { nieuw: CartLine[]; toegevoegd: boolean; naarMand: () => void }) {
  const { lines, open } = useCart();
  const router = useRouter();
  const dialoog = useRef<HTMLDialogElement>(null);
  const mandOpen = open && !toegevoegd;
  const voorOpenen = useVeegDicht(dialoog, true);
  // Al bij "Toegevoegd": dan staat "Past hier goed bij" er meteen als de mand opengaat.
  const { info, mislukt } = useMandinfo(lines, open);
  // Wat intussen in de mand ligt valt meteen weg, ook voordat de nieuwe keuze er is.
  const aanraders = info?.aanraders.filter((a) => !lines.some((l) => l.productId === a.naar));

  useEffect(() => {
    const el = dialoog.current;
    if (!el) return;
    if (mandOpen && !el.open) {
      voorOpenen.current();
      el.showModal();
    }
    if (!mandOpen && el.open) el.close();
  }, [mandOpen, voorOpenen]);

  useEffect(() => {
    if (mandOpen && info) meldGetoond("cart", info.aanraders.map((a) => ({ from: a.van, to: a.naar })));
  }, [mandOpen, info]);

  return (
    <>
      <Toegevoegd open={open && toegevoegd} regels={nieuw} onMand={naarMand} onSluit={() => toegevoegd && cart.close()} />
      <dialog
        ref={dialoog}
        aria-labelledby="mand-titel"
        // Op desktop zo hoog als wat erin staat; height auto zou het vlak over het hele scherm rekken.
        className="paneel mand md:h-fit!"
        onClose={(e) => e.target === e.currentTarget && mandOpen && cart.close()}
        // Een klik ernaast sluit; een klik op een link ook, want dan gaat de klant naar een andere pagina.
        onClick={(e) => (e.target === e.currentTarget || (e.target as Element).closest("a[href^='/']")) && cart.close()}
      >
        <div className="h-full overflow-y-auto overscroll-contain md:h-auto md:max-h-[inherit]">
          <Winkelmand
            regels={lines}
            aanraders={aanraders}
            ingelogd={info?.ingelogd ?? (mislukt ? false : null)}
            regelinfo={info?.regels}
            titelId="mand-titel"
            onAantal={cart.setQty}
            onSluit={cart.close}
            onAfrekenen={() => {
              cart.close();
              // Neemt Hotjar al op, dan met een volle lading: op afrekenen mag hij niet draaien (lib/meten.ts).
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              if (window.hj) location.assign("/afrekenen");
              else router.push("/afrekenen");
            }}
          />
        </div>
      </dialog>
    </>
  );
}
