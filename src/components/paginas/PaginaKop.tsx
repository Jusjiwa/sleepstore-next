import { Heading } from "../Heading";

/** Titel van een losse pagina met een regel eronder. */
export function PaginaKop({ titel, tekst }: { titel: string; tekst?: string }) {
  return (
    <div className="grid content-start gap-2">
      <Heading as="h1" className="letter-sectie">
        {titel}
      </Heading>
      {tekst && <p className="letter-tekst text-muted">{tekst}</p>}
    </div>
  );
}
