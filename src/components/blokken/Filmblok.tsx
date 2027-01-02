import { Heading } from "../Heading";
import { Film } from "./Film";

/** Blauw partnerblok met film. Titel, tekst en film zijn te wisselen; tekst en duur mogen ontbreken. */
export function Filmblok({ titel, tekst, film, demo }: { /** Regels met \n gelden alleen op volle breedte. */ titel: string; tekst?: string; film: { adres: string | null; poster: string; duur?: string }; demo: boolean }) {
  const naam = titel.replaceAll("\n", " ");
  return (
    <section aria-labelledby="filmblok" className="sectie">
      <div className="vlak">
        <div className="overflow-hidden rounded-2xl bg-dcb kop:grid kop:min-h-140 kop:grid-cols-[48.788%_1fr]">
          <div className="relative h-50.25 md:h-100 kop:h-auto">
            <Film {...film} titel={naam} demo={demo} />
          </div>
          <div className="grid content-center gap-2 p-6 md:gap-4 md:p-10">
            <Heading ruim id="filmblok" className="letter-sectie text-white max-[359px]:text-kaart-t! vol:text-blok vol:whitespace-pre-line">
              {titel}
            </Heading>
            {tekst && <p className="letter-tekst max-w-130 text-dcb-text">{tekst}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
