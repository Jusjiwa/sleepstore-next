"use client";
import { useEffect, useState, type FormEvent } from "react";
import { laadOpnieuw, onthoudIngelogd } from "./sessie";

/**
 * De knop is een echt formulier en werkt dus ook zonder script. Dit onderdeel staat op elke pagina met klantgegevens en
 * bewaakt daarom ook de terugknop: een pagina die de browser bewaart gaat uit beeld en laadt bij terugkomen opnieuw.
 */
export function Uitloggen({ actie, className }: { actie: () => Promise<void>; className: string }) {
  const [stand, setStand] = useState<"rust" | "bezig" | "mislukt">("rust");
  useEffect(() => {
    onthoudIngelogd(true);
    const weg = (e: PageTransitionEvent) => void (e.persisted && (document.body.hidden = true));
    const terug = (e: PageTransitionEvent) => void (e.persisted && laadOpnieuw());
    addEventListener("pagehide", weg);
    addEventListener("pageshow", terug);
    return () => {
      removeEventListener("pagehide", weg);
      removeEventListener("pageshow", terug);
    };
  }, []);
  const uit = async (e: FormEvent) => {
    e.preventDefault();
    setStand("bezig");
    try {
      await actie();
    } catch {
      return setStand("mislukt");
    }
    onthoudIngelogd(false);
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
