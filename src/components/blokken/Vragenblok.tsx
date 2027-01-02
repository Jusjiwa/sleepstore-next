import { LINKS, voorladen } from "@/lib/view/links";
import type { VraagAntwoord } from "@/lib/view/types";
import { Heading } from "../Heading";
import { TekstLink } from "../ui/Knop";
import { AlleVragen } from "../ui/Vragen";

/** "Veelgestelde vragen" met links de uitleg; op de telefoon staat de uitleg onder de vragen. */
export function Vragenblok({ vragen }: { vragen: VraagAntwoord[] }) {
  return (
    <section aria-labelledby="vragenblok" className="sectie">
      <div className="inhoud grid gap-6 kop:grid-cols-[400px_1fr] kop:grid-rows-[auto_1fr] kop:gap-x-16 kop:gap-y-2">
        <Heading id="vragenblok" className="letter-sectie">
          Veelgestelde vragen
        </Heading>
        <div className="kop:col-start-2 kop:row-span-2 kop:row-start-1">
          <AlleVragen vragen={vragen} eersteOpen />
        </div>
        <p className="letter-tekst max-w-regel text-muted">
          Heb je een vraag? We helpen je graag verder. Dit zijn de vragen die we het vaakst krijgen, de rest staat bij{" "}
          <TekstLink href={LINKS.vragen} prefetch={voorladen(LINKS.vragen)}>
            alle vragen
          </TekstLink>
          . Kom je er niet uit, neem dan{" "}
          <TekstLink href={LINKS.contact} prefetch={voorladen(LINKS.contact)}>
            contact
          </TekstLink>{" "}
          met ons op.
        </p>
      </div>
    </section>
  );
}
