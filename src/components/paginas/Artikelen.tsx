// Genummerde artikelen van de algemene voorwaarden (Paper, "Algemene voorwaarden").
import Link from "next/link";
import type { Artikel } from "@/lib/view/voorwaarden";
import { Heading } from "../Heading";

function Alinea({ tekst, link }: { tekst: string; link?: Artikel["link"] }) {
  const plek = link ? tekst.indexOf(link.woord) : -1;
  if (!link || plek < 0) return <p>{tekst}</p>;
  return (
    <p>
      {tekst.slice(0, plek)}
      <Link href={link.href} className="streep text-ink">
        {link.woord}
      </Link>
      {tekst.slice(plek + link.woord.length)}
    </p>
  );
}

/** bijgewerkt: "12 januari 2027". Zonder datum staat de laatste regel er niet. */
export function Artikelen({ artikelen, bijgewerkt }: { artikelen: Artikel[]; bijgewerkt?: string | null }) {
  return (
    <div className="grid max-w-180 gap-6 md:gap-10">
      {artikelen.map(({ kop, alineas, link }, i) => (
        <section key={kop} className="grid gap-2">
          <Heading className="letter-titel">{`${i + 1}. ${kop}`}</Heading>
          <div className="letter-tekst grid gap-4 text-muted">
            {alineas.map((a) => (
              <Alinea key={a} tekst={a} link={link} />
            ))}
          </div>
        </section>
      ))}
      {bijgewerkt && <p className="letter-klein text-muted">Laatst bijgewerkt: {bijgewerkt}</p>}
    </div>
  );
}
