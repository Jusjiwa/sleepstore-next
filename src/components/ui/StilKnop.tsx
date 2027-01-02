/**
 * Onzichtbare knop over iets dat blijft bewegen: een tik zet het stil en weer aan, net als bij het spaarvarken. Wat langer dan vijf
 * seconden vanzelf beweegt moet te stoppen zijn (WCAG 2.2.2). Ligt onder de links en punten die er al in staan.
 */
export const StilKnop = ({ stil, onWissel, className = "" }: { stil: boolean; onWissel: (knop: HTMLElement) => void; className?: string }) => (
  <button type="button" aria-pressed={stil} aria-label="Beweging stilzetten" onClick={(e) => onWissel(e.currentTarget)} className={`stilknop absolute inset-0 focus-visible:-outline-offset-2 ${className}`} />
);
