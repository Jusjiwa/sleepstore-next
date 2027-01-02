import { useEffect } from "react";
import { laadOpnieuw } from "./sessie";

/**
 * Voor een pagina met klantgegevens. Bewaart de browser hem voor de terugknop, dan gaat hij eerst uit beeld en laadt hij bij
 * terugkomen opnieuw: wie intussen is uitgelogd ziet niets meer.
 */
export function useVersTerug(actief = true) {
  useEffect(() => {
    if (!actief) return;
    const weg = (e: PageTransitionEvent) => void (e.persisted && (document.body.hidden = true));
    const terug = (e: PageTransitionEvent) => void (e.persisted && laadOpnieuw());
    addEventListener("pagehide", weg);
    addEventListener("pageshow", terug);
    return () => {
      removeEventListener("pagehide", weg);
      removeEventListener("pageshow", terug);
    };
  }, [actief]);
}
