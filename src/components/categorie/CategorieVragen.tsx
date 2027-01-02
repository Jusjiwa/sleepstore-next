import type { VraagAntwoord } from "@/lib/view/types";
import { Vragenblok } from "../blokken/Vragenblok";
import { Heading } from "../Heading";

/** Onderkant van een categorie: de vragen en daaronder twee korte stukken tekst. */
export function CategorieVragen({ vragen, stukken }: { vragen: VraagAntwoord[]; stukken: { kop: string; tekst: string }[] }) {
  return (
    <>
      <Vragenblok vragen={vragen} />
      {stukken.length > 0 && (
        <section aria-label="Meer over deze producten" className="inhoud sectie">
          <div className="grid gap-6 md:grid-cols-2 md:gap-16">
            {stukken.map((s) => (
              <div key={s.kop} className="grid content-start gap-2">
                <Heading className="letter-titel">{s.kop}</Heading>
                <p className="letter-tekst text-muted">{s.tekst}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
