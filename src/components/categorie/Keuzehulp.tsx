import { Heading } from "../Heading";

/** "Welke lakenset past bij jou?": drie korte stappen naast elkaar, op de telefoon onder elkaar. */
export function Keuzehulp({ titel, stappen }: { titel: string; stappen: { kop: string; tekst: string }[] }) {
  return (
    <section aria-label={titel} className="inhoud sectie">
      <Heading className="letter-sectie">{titel}</Heading>
      <div className="mt-6 grid gap-6 md:grid-cols-3">
        {stappen.map((s) => (
          <div key={s.kop} className="grid content-start gap-2">
            <Heading as="h3" className="letter-titel">
              {s.kop}
            </Heading>
            <p className="letter-tekst text-muted">{s.tekst}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
