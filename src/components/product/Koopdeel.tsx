"use client";
// Rechterkolom van elke productpagina, van boven naar beneden: naam, recensieregel, prijs, drie punten, keuzes,
// voorraadregel, bestelknop en puntenbalk. De keuze zelf staat in ProductBovenkant, want de galerij kijkt mee.
import { useEffect, useId, useRef, useState } from "react";
import { bedragKaart, dollars } from "@/lib/money";
import { bestaat, gekozen, laagste, optieUit, seintjeOver, seintjeVoor, type Keuze, type KeuzeGroep, type Variant } from "@/lib/view/koop";
import type { CartLine } from "@/lib/cart";
import { spaarpunten } from "@/lib/checkout-schema";
import type { ProductPunt } from "@/lib/view/types";
import { OntwerpLabel } from "../blokken/Mandje";
import { RecensieScore } from "../blokken/RecensieScore";
import { VoorraadRegel } from "../blokken/Winkelkaart";
import { Heading } from "../Heading";
import { Knop } from "../ui/Knop";
import { Bestelbalk } from "./Bestelbalk";
import { Aantalkeuze, Fotokeuze, Kleurkeuze, Maatlijst, Vakkenkeuze } from "./keuzes";
import { Maathulp } from "./Maathulp";
import { ProductPunten } from "./ProductPunten";
import { Puntenbalk } from "./Puntenbalk";
import { Seintje, type SeintjeUitslag } from "./Seintje";

export interface KoopProduct {
  naam: string;
  /** In een zin, met lidwoord: "de Jersey hoeslaken". Voor WhatsApp vragen. */
  onderwerp: string;
  /** "dit kussen": in de tekst bij uitverkocht als het hele product weg is. */
  ditProduct?: string;
  groepen: KeuzeGroep[];
  /** Minstens een. Kleuren die in de winkel losse producten zijn staan hier als variant met hun eigen productId. */
  varianten: Variant[];
  punten: ProductPunt[];
  /** Foto voor de winkelmand en de bestelbalk. */
  foto: string | null;
  /** false: geen puntenbalk (gift voucher). */
  spaarpunten?: boolean;
  /** Korte regel onder de prijs: "Inclusief kussenslopen". */
  toelichting?: string;
  /** Staat nog niet in WooCommerce: te bekijken, niet te koop. */
  ontwerp?: boolean;
}

export function Koopdeel({
  product,
  keuze,
  onKeuze,
  onBestel,
  onSeintje,
  ingelogd,
  beginNummer,
  balk = true,
}: {
  product: KoopProduct;
  keuze: Keuze;
  onKeuze: (groep: string, waarde: string) => void;
  onBestel: (regel: CartLine) => void;
  onSeintje: (nummer: string, wat: { productId: number; variationId: number }) => Promise<SeintjeUitslag>;
  ingelogd?: boolean;
  beginNummer?: string;
  /** De vaste balk onderin; uit op de controlepagina, daar staan er anders zes over elkaar. */
  balk?: boolean;
}) {
  const id = useId();
  const knop = useRef<HTMLButtonElement>(null);
  const lijst = useRef<HTMLSelectElement>(null);
  // undefined: nog niet voorbij geweest, dan hoeft de balk (en zijn foto) er ook nog niet te zijn.
  const [voorbij, setVoorbij] = useState<boolean>();
  const { groepen, varianten } = product;
  const variant = gekozen(varianten, keuze);
  const cents = variant?.cents ?? laagste(varianten, keuze) ?? laagste(varianten, {}) ?? 0;
  const passend = varianten.filter((v) => Object.entries(keuze).every(([g, w]) => v.keuzes[g] === w));
  const uitverkocht = passend.every((v) => v.voorraad === "uitverkocht");
  const naam = passend[0]?.naam ?? product.naam;
  // Nog geen maat gekozen: "Op voorraad" zodra er een maat direct mee kan.
  const voorraad = variant?.voorraad ?? passend.find((v) => v.voorraad === "op-voorraad" || v.voorraad === "bijna-uitverkocht")?.voorraad ?? passend[0]?.voorraad ?? "uitverkocht";

  // De balk komt pas als de bestelknop boven uit beeld is geschoven: nooit twee grote knoppen tegelijk.
  useEffect(() => {
    const el = knop.current;
    if (!el || !balk) return;
    // Alles onder het scherm telt als "nog niet voorbij". Dan meldt de browser het ook als je er in een keer overheen springt.
    const kijker = new IntersectionObserver(([e]) => setVoorbij((was) => (!e.isIntersecting && e.boundingClientRect.top < 0) || (was && false)), { rootMargin: "0px 0px 100000px" });
    kijker.observe(el);
    return () => {
      kijker.disconnect();
      setVoorbij(undefined);
    };
  }, [balk, uitverkocht]);

  const bestel = () => {
    if (variant) return variant.regel ? onBestel(variant.regel) : undefined;
    // Nog geen maat: open de lijst. Niet elke browser kan dat; de focus en het scrollen werken altijd.
    const el = lijst.current;
    el?.scrollIntoView({ block: "center" });
    el?.focus();
    try {
      el?.showPicker();
    } catch {
      /* de klant opent hem zelf */
    }
  };

  const veld = (g: KeuzeGroep) => {
    // Een kleur is pas uitverkocht als hij in elke maat op is; een maat bij de kleur die gekozen is.
    const rest = g.naam === "Kleur" ? {} : Object.fromEntries(Object.entries(keuze).filter(([naam]) => naam !== g.naam));
    const isEr = (waarde: string) => bestaat(varianten, rest, g.naam, waarde);
    const basis = {
      gekozen: keuze[g.naam],
      onKies: (waarde: string) => onKeuze(g.naam, waarde),
      uitverkocht: (waarde: string) => optieUit(varianten, rest, g.naam, waarde),
      prijs: (waarde: string) => laagste(varianten, { ...rest, [g.naam]: waarde }),
    };
    switch (g.soort) {
      case "bolletjes":
        return <Kleurkeuze groep={g} {...basis} />;
      case "fotos":
        return <Fotokeuze groep={g} {...basis} />;
      case "aantal":
        return <Aantalkeuze groep={g} {...basis} />;
      case "vakken":
        return <Vakkenkeuze groep={g} {...basis} />;
      case "lijst":
        return (
          <Maatlijst
            groep={{ ...g, opties: g.opties.filter((o) => isEr(o.naam)) }}
            {...basis}
            id={`${id}-${g.naam}`}
            lijst={lijst}
            hulp={g.hulp && <Maathulp maten={g.hulp.filter((m) => isEr(m.value))} gekozen={keuze[g.naam]} onKies={basis.onKies} uitverkocht={basis.uitverkocht} onderwerp={product.onderwerp} />}
          />
        );
    }
  };

  return (
    <div>
      <div className="relative">
        {product.ontwerp && (
          <div className="relative h-11">
            <OntwerpLabel />
          </div>
        )}
        <Heading as="h1" className="letter-product">
          {naam}
        </Heading>
      </div>
      <div className="mt-2">
        <RecensieScore plek="product" />
      </div>
      <p aria-live="polite" className="mt-4 flex items-baseline gap-2">
        <span className="letter-prijs">
          <span className="sr-only">SRD </span>
          {bedragKaart(cents)}
        </span>
        <span className="text-tekst text-muted">{dollars(cents)}</span>
      </p>
      {product.toelichting && <p className="letter-klein mt-1 text-muted">{product.toelichting}</p>}
      <div className="mt-4">
        <ProductPunten punten={product.punten} />
      </div>
      {groepen.length > 0 && (
        <div className="mt-6 grid gap-6">
          {groepen.map((g) => (
            <div key={g.naam} data-keuze={g.naam}>
              {veld(g)}
            </div>
          ))}
        </div>
      )}
      <div className="mt-6 grid gap-3">
        {uitverkocht ? (
          <Seintje
            // Een andere keuze is een andere aanvraag: begin opnieuw.
            key={Object.values(keuze).join()}
            wat={seintjeOver(varianten, keuze, product.ditProduct)}
            beginNummer={beginNummer}
            onVerstuur={async (nummer) => {
              const wat = seintjeVoor(varianten, keuze);
              return wat ? onSeintje(nummer, wat) : "verbinding";
            }}
          />
        ) : (
          <>
            <VoorraadRegel voorraad={voorraad} />
            <Knop ref={knop} groot onClick={bestel} disabled={product.ontwerp}>
              In winkelmand
            </Knop>
            {product.spaarpunten !== false && <Puntenbalk punten={spaarpunten(cents)} ingelogd={ingelogd} />}
          </>
        )}
      </div>
      {balk && voorbij !== undefined && !uitverkocht && !product.ontwerp && <Bestelbalk zicht={voorbij} naam={naam} keuze={groepen.flatMap((g) => (g.soort === "aantal" ? g.opties.find((o) => o.naam === keuze[g.naam])?.toon : undefined) ?? keuze[g.naam] ?? []).join(", ")} cents={cents} foto={variant?.foto ?? product.foto} onBestel={bestel} />}
    </div>
  );
}
