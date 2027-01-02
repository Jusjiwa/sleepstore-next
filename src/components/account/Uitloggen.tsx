"use client";
import { useEffect, useState, type FormEvent } from "react";
import { wisAfrekenen } from "../afrekenen/opslag";
import { laadOpnieuw, onthoudIngelogd } from "./sessie";
import { useVersTerug } from "./useVersTerug";

/**
 * De knop is een echt formulier en werkt dus ook zonder script. Dit onderdeel staat op elke pagina met klantgegevens en
 * bewaakt daarom ook de terugknop (useVersTerug). Na het uitloggen blijft ook van het afrekenen niets achter.
 */
export function Uitloggen({ actie, className }: { actie: () => Promise<void>; className: string }) {
  const [stand, setStand] = useState<"rust" | "bezig" | "mislukt">("rust");
  useEffect(() => onthoudIngelogd(true), []);
  useVersTerug();
  const uit = async (e: FormEvent) => {
    e.preventDefault();
    setStand("bezig");
    try {
      await actie();
    } catch {
      return setStand("mislukt");
    }
    onthoudIngelogd(false);
    wisAfrekenen();
    laadOpnieuw("/account");
  };
  return (
    <form action={actie} onSubmit={uit}>
      <button type="submit" disabled={stand === "bezig"} className={className}>
        Uitloggen
      </button>
      {stand === "mislukt" && (
        <p role="alert" className="letter-klein mt-2 font-bold text-accent">
          Uitloggen is niet gelukt. Probeer het opnieuw.
        </p>
      )}
    </form>
  );
}
