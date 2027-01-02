import type { ReactNode } from "react";
import { ClockIcon } from "../Icons";

/** Lichtblauw blok met een klok: "Betaal meteen ..." en de melding bij een pre-order. */
export const Blauwblok = ({ vet, children }: { vet: string; children: ReactNode }) => (
  <p className="letter-tekst flex gap-3 rounded-xl bg-selected-tint p-4 md:p-6">
    <ClockIcon className="size-6 shrink-0 text-selected" />
    <span>
      <b className="font-bold">{vet}</b> {children}
    </span>
  </p>
);

/** LET OP voor wie de tekst wijzigt: voor de klant altijd 3 dagen, nergens een andere termijn (besluit eigenaar). */
export const BetaalMeteen = () => <Blauwblok vet="Betaal meteen, dan is je bestelling van jou.">Pas na je betaling leggen we hem apart. Betaal uiterlijk binnen 3 dagen.</Blauwblok>;
