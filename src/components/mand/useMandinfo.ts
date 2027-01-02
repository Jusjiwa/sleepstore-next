"use client";
import { useEffect, useState } from "react";
import { lineKey, type CartLine } from "@/lib/cart";
import { cart } from "@/lib/cart-store";
import type { Mandinfo } from "@/lib/view/mandinfo";

/**
 * Haalt op wat de winkel over deze mand weet, en zet de prijzen van nu op de bewaarde regels. Een ander aantal is geen nieuwe
 * vraag. null: nog niet bekend of niet gelukt; de mand werkt dan gewoon door.
 */
export function useMandinfo(regels: CartLine[], actief: boolean): { info: Mandinfo | null; mislukt: boolean; prijsGewijzigd: boolean } {
  const vraag = actief ? regels.map(lineKey).join(",") : "";
  const [stand, setStand] = useState<{ info: Mandinfo | null; mislukt: boolean; prijsGewijzigd: boolean }>({ info: null, mislukt: false, prijsGewijzigd: false });
  useEffect(() => {
    if (!vraag) return;
    const stop = new AbortController();
    fetch(`/afrekenen/mand?r=${vraag}`, { signal: stop.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Mandinfo>) : Promise.reject(new Error(String(r.status)))))
      .then((info) => {
        const gewijzigd = cart.reprice(Object.fromEntries(Object.entries(info.regels).map(([k, r]) => [k, r.cents])));
        setStand((s) => ({ info, mislukt: false, prijsGewijzigd: s.prijsGewijzigd || gewijzigd }));
      })
      .catch(() => !stop.signal.aborted && setStand((s) => ({ ...s, mislukt: true })));
    return () => stop.abort();
  }, [vraag]);
  return stand;
}
