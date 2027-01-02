"use client";
// Bovenste deel van een productpagina: galerij links (758), koopdeel rechts (426), op de telefoon onder elkaar. De foto
// van de gekozen kleur komt vooraan. Wat onder de bestelknop hoort (hulpblok, uitklappers) komt als children mee, zodat
// dat gewoon server-HTML blijft.
import { useState, type ReactNode } from "react";
import type { CartLine } from "@/lib/cart";
import { cart } from "@/lib/cart-store";
import { begin, gekozen, type Keuze, type Variant } from "@/lib/view/koop";
import type { FilmInGalerij, Foto } from "@/lib/view/types";
import { Galerij } from "./Galerij";
import { Koopdeel, type KoopProduct } from "./Koopdeel";
import type { SeintjeUitslag } from "./Seintje";

/** Meldt het nummer aan bij de winkel. De tekst boven de knop is de toestemming, daarom gaat die altijd mee. */
async function meldAan(phone: string, v: Variant): Promise<SeintjeUitslag> {
  const antwoord = await fetch("/api/stock-alert", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, consent: true, productId: v.productId, variationId: v.variationId }) });
  return antwoord.ok ? "gelukt" : antwoord.status === 400 ? "nummer" : "verbinding";
}

export function ProductBovenkant({
  product,
  fotos,
  film,
  alleFotos,
  voorkeur,
  ingelogd,
  beginNummer,
  balk,
  onBestel = (regel) => cart.add([regel]),
  onSeintje = meldAan,
  children,
}: {
  product: KoopProduct;
  /** In de volgorde van de winkel. */
  fotos: Foto[];
  film?: FilmInGalerij;
  /** Alle foto's op desktop onder elkaar (hoeslaken) in plaats van drie en een knop. */
  alleFotos?: boolean;
  /** Waarmee de pagina opent, bijvoorbeeld { Kleur: "Grijs" } op de pagina van de grijze. */
  voorkeur?: Keuze;
  ingelogd?: boolean;
  beginNummer?: string;
  balk?: boolean;
  onBestel?: (regel: CartLine) => void;
  onSeintje?: (nummer: string, variant: Variant) => Promise<SeintjeUitslag>;
  children?: ReactNode;
}) {
  const [keuze, setKeuze] = useState(() => begin(product.groepen, product.varianten, voorkeur));
  // De kleur bepaalt de foto, ook als de maat nog niet gekozen is.
  const voorop = (gekozen(product.varianten, keuze) ?? product.varianten.find((v) => Object.entries(keuze).every(([g, w]) => v.keuzes[g] === w)))?.foto;
  return (
    <div className="grid grid-cols-1 gap-4 kop:grid-cols-[minmax(0,758fr)_minmax(22rem,426fr)] kop:items-start kop:gap-14">
      <Galerij fotos={fotos} titel={product.naam} film={film} voorop={voorop} alles={alleFotos} />
      <div className="min-w-0">
        <Koopdeel product={product} keuze={keuze} onKeuze={(groep, waarde) => setKeuze((k) => ({ ...k, [groep]: waarde }))} onBestel={onBestel} onSeintje={onSeintje} ingelogd={ingelogd} beginNummer={beginNummer} balk={balk} />
        {children}
      </div>
    </div>
  );
}
