import type { CardProduct } from "@/lib/view/types";
import { Heading } from "../Heading";
import { Winkelkaart } from "../blokken/Winkelkaart";

/** Kaarten van een categorie of van zoekresultaten: telefoon 2, vanaf 768 drie, vanaf 1400 vier naast elkaar. */
export function Raster({ producten, label, smal = false, voorrang = false }: { producten: CardProduct[]; label: string; /** Naast een filterkolom: hooguit drie naast elkaar. */ smal?: boolean; /** Bovenaan de pagina: de eerste kaarten meteen laden. */ voorrang?: boolean }) {
  // Kaarten in een rij houden evenveel regels vrij voor de naam. Lange namen ("Bamboekatoen lakenset ...") vragen er meer.
  const langste = Math.max(0, ...producten.map((p) => p.naam.length));
  const naamregels = langste > 26 ? 3 : langste > 14 ? 2 : 1;
  return (
    <>
      {/* Zonder tussenkop slaat de pagina een niveau over: van de paginatitel naar de naam op een kaart. */}
      <Heading className="sr-only">Producten</Heading>
      <ul aria-label={label} className={`grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-6 md:gap-y-10 ${smal ? "md:max-kop:grid-cols-2" : "vol:grid-cols-4"}`}>
        {producten.map((p, i) => (
          <li key={p.slug}>
            <Winkelkaart product={p} naamregels={naamregels} eerst={voorrang && i < 2} />
          </li>
        ))}
      </ul>
    </>
  );
}
