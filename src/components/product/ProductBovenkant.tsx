"use client";
// Bovenste deel van een productpagina: galerij links (758), koopdeel rechts (426), op de telefoon onder elkaar. Wat onder de
// bestelknop hoort (hulpblok, uitklappers) komt als children mee, zodat dat gewoon server-HTML blijft.
// De pagina staat vooraf klaar met de standaardkeuze. In de browser komt daar de keuze uit het adres overheen, en elke
// nieuwe keuze gaat terug het adres in: zo is precies deze kleur en maat te delen.
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import type { CartLine } from "@/lib/cart";
import { cart } from "@/lib/cart-store";
import { begin, gekozen, kies, laagste, leesAdres, maakAdres, type Keuze, type Variant } from "@/lib/view/koop";
import type { FilmInGalerij, Foto } from "@/lib/view/types";
import { ViewContent } from "../Tracking";
import { Kruimelregel } from "../ui/Kruimelregel";
import { Galerij } from "./Galerij";
import { Koopdeel, type KoopProduct } from "./Koopdeel";
import type { SeintjeUitslag } from "./Seintje";

/** Meldt het nummer aan bij de winkel. De tekst boven de knop is de toestemming, daarom gaat die altijd mee. */
async function meldAan(phone: string, wat: { productId: number; variationId: number }): Promise<SeintjeUitslag> {
  const antwoord = await fetch("/api/stock-alert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, consent: true, ...wat }) });
  return antwoord.ok ? "gelukt" : antwoord.status === 400 ? "nummer" : "verbinding";
}

/** Meldt elke verandering van het adres: terugknop, of een link naar dezelfde pagina met een andere kleur. */
function AdresLezer({ onAdres }: { onAdres: () => void }) {
  const pad = usePathname();
  const vraag = useSearchParams().toString();
  const lees = useEffectEvent(onAdres);
  useEffect(() => lees(), [pad, vraag]);
  return null;
}

export function ProductBovenkant({
  product,
  fotos,
  fotosPerKleur,
  film,
  alleFotos,
  vierkant,
  voorkeur,
  kruimels,
  paginatitels,
  metAdres = false,
  ingelogd,
  beginNummer,
  balk,
  children,
}: {
  product: KoopProduct;
  /** In de volgorde van de winkel. */
  fotos: Foto[];
  /** Eigen rij foto's per kleur. Zonder dit komt alleen de foto van de gekozen kleur vooraan. */
  fotosPerKleur?: Record<string, Foto[]>;
  film?: FilmInGalerij;
  /** Alle foto's op desktop onder elkaar (hoeslaken) in plaats van drie en een knop. */
  alleFotos?: boolean;
  vierkant?: boolean;
  /** Waarmee de pagina opent: de kleur waar deze pagina over gaat. */
  voorkeur?: Keuze;
  /** Het pad naar deze pagina. De laatste stap is de naam, en die kan met de kleur meeveranderen. */
  kruimels?: { tussen: { naam: string; href: string }[] };
  /** Titel van het tabblad per kleur, als elke kleur een eigen pagina heeft. */
  paginatitels?: Record<string, string>;
  /** De echte productpagina: de keuze staat in het adres en het bekijken telt mee in de metingen. */
  metAdres?: boolean;
  ingelogd?: boolean;
  beginNummer?: string;
  balk?: boolean;
  children?: ReactNode;
}) {
  const { groepen, varianten } = product;
  const [keuze, setKeuze] = useState(() => begin(groepen, varianten, voorkeur));
  const [bekeken, setBekeken] = useState<{ productId: number; name: string; priceCents: number } | null>(null);
  const vak = useRef<HTMLDivElement>(null);

  const zet = (nieuw: Keuze) => {
    setKeuze(nieuw);
    if (!metAdres) return;
    // Geen navigatie: alles voor elke kleur staat al in de pagina, alleen het adres verandert.
    window.history.replaceState(null, "", maakAdres(groepen, varianten, nieuw, window.location) + window.location.hash);
    zetTitel(nieuw);
  };
  const zetTitel = ({ Kleur }: Keuze) => {
    if (paginatitels?.[Kleur]) document.title = paginatitels[Kleur];
  };
  const lees = () => {
    const nieuw = begin(groepen, varianten, { ...voorkeur, ...leesAdres(groepen, varianten, window.location) });
    setKeuze(nieuw);
    // Nog een keer: Next zet bij een nieuw adres soms de titel van de pagina terug.
    zetTitel(nieuw);
  };

  const start = useEffectEvent(() => {
    // Wie al koos voordat de pagina wakker was: de lijst staat dan goed, maar React weet er nog niet van.
    const aangetikt: Keuze = {};
    for (const el of vak.current?.querySelectorAll<HTMLElement>("[data-keuze]") ?? []) {
      const veld = el.querySelector<HTMLSelectElement | HTMLInputElement>("select, input:checked");
      const naam = el.dataset.keuze!;
      if (veld?.value && veld.value !== keuze[naam]) aangetikt[naam] = veld.value;
    }
    const uitAdres = metAdres ? begin(groepen, varianten, { ...voorkeur, ...leesAdres(groepen, varianten, window.location) }) : keuze;
    const eerste = Object.entries(aangetikt).reduce((k, [groep, waarde]) => kies(groepen, varianten, k, groep, waarde), uitAdres);
    if (Object.keys(aangetikt).length) zet(eerste);
    else setKeuze(eerste);
    const v = varianten.find((x) => Object.entries(eerste).every(([g, w]) => x.keuzes[g] === w));
    if (metAdres && v?.productId) setBekeken({ productId: v.productId, name: v.naam ?? product.naam, priceCents: gekozen(varianten, eerste)?.cents ?? laagste(varianten, eerste) ?? v.cents });
  });
  // eslint-disable-next-line react-hooks/set-state-in-effect -- eenmalig: neemt over wat er al in het adres en in de velden staat.
  useEffect(() => start(), []);

  // De kleur bepaalt de foto, ook als de maat nog niet gekozen is.
  const nu: Variant | undefined = gekozen(varianten, keuze) ?? varianten.find((v) => Object.entries(keuze).every(([g, w]) => v.keuzes[g] === w));
  const naam = nu?.naam ?? product.naam;
  return (
    <>
      {kruimels && <Kruimelregel tussen={kruimels.tussen} pagina={naam} />}
      {metAdres && (
        <Suspense fallback={null}>
          <AdresLezer onAdres={lees} />
        </Suspense>
      )}
      {bekeken && <ViewContent {...bekeken} />}
      <div ref={vak} className={`grid grid-cols-1 gap-4 kop:grid-cols-[minmax(0,758fr)_minmax(22rem,426fr)] kop:items-start kop:gap-14 ${kruimels ? "md:pt-4" : ""}`}>
        <Galerij fotos={fotosPerKleur?.[keuze.Kleur] ?? fotos} titel={naam} film={film} voorop={fotosPerKleur ? undefined : nu?.foto} alles={alleFotos} vierkant={vierkant} />
        <div className="min-w-0">
          <Koopdeel product={product} keuze={keuze} onKeuze={(groep, waarde) => zet(kies(groepen, varianten, keuze, groep, waarde))} onBestel={(regel: CartLine) => cart.add([regel])} onSeintje={meldAan} ingelogd={ingelogd} beginNummer={beginNummer} balk={balk} />
          {children}
        </div>
      </div>
    </>
  );
}
