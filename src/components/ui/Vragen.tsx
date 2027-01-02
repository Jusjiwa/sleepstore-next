// Uitklapvragen. Server-HTML met <details>: werkt zonder JavaScript en met het toetsenbord.
import type { VraagAntwoord } from "@/lib/view/types";
import { Heading } from "../Heading";
import { ChevronIcon } from "../Icons";

/**
 * groot: de vragen op homepage en categorie (Tenor, rij van 64, op de telefoon 72).
 * compact: de vragenpagina (vette regel van 56).
 */
export function AlleVragen({ vragen, vorm = "groot", eersteOpen = false }: { vragen: VraagAntwoord[]; vorm?: "groot" | "compact"; eersteOpen?: boolean }) {
  const groot = vorm === "groot";
  return (
    <div className={groot ? "" : "border-t border-line"}>
      {vragen.map(({ vraag, antwoord }, i) => (
        <details key={vraag} open={eersteOpen && i === 0} className={`border-b border-line ${groot ? "max-md:last:border-b-0" : ""}`}>
          <summary className={`group flex items-center justify-between gap-4 ${groot ? `min-h-18 ${i === 0 ? "md:min-h-12 md:pb-3.75" : "md:min-h-16"}` : "min-h-14 py-3"}`}>
            {/* Een kop in de lijst: zo springt een schermlezer van vraag naar vraag. */}
            <Heading as="h3" className={`min-w-0 flex-1 ${groot ? "letter-titel" : "letter-knop font-sans"}`}>{vraag}</Heading>
            <ChevronIcon className="chev size-5 groep-muis:text-muted" />
          </summary>
          {antwoord ? (
            <p className={`letter-tekst text-muted ${groot ? "max-w-regel pb-6" : "max-w-170 pb-4"}`}>{antwoord}</p>
          ) : (
            <div className="pb-6">
              <NogNodig>Antwoord nog nodig</NogNodig>
            </div>
          )}
        </details>
      ))}
    </div>
  );
}

/** Gemarkeerde lege plek: hier ontbreekt iets dat de eigenaar nog moet aanleveren. */
export function NogNodig({ children, className = "" }: { children: string; className?: string }) {
  return <p className={`letter-klein inline-grid place-items-center rounded-xl border border-dashed border-field px-3 py-2 text-center text-muted ${className}`}>{children}</p>;
}
