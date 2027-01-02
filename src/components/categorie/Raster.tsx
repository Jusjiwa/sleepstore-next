import type { CardProduct } from "@/lib/view/types";
import { Winkelkaart } from "../blokken/Winkelkaart";

/** Kaarten van een categorie of van zoekresultaten: telefoon 2, vanaf 768 drie, vanaf 1400 vier naast elkaar. */
export function Raster({ producten, label, smal = false }: { producten: CardProduct[]; label: string; /** Naast een filterkolom: hooguit drie naast elkaar. */ smal?: boolean }) {
  // Kaarten in een rij houden evenveel regels vrij voor de naam. Lange namen ("Bamboekatoen lakenset ...") vragen er meer.
  const langste = Math.max(0, ...producten.map((p) => p.naam.length));
  const naamregels = langste > 26 ? 3 : langste > 14 ? 2 : 1;
  return (
    <ul aria-label={label} className={`grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-3 md:gap-x-6 md:gap-y-10 ${smal ? "md:max-kop:grid-cols-2" : "vol:grid-cols-4"}`}>
      {producten.map((p) => (
        <li key={p.slug}>
          <Winkelkaart product={p} naamregels={naamregels} />
        </li>
      ))}
    </ul>
  );
}
