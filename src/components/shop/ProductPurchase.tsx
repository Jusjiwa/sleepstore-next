"use client";
// Het koopgedeelte van elke productpagina: prijs, keuzes (maat, aantal, waarde, kleur binnen het product), aantal en
// de bestelknop. De kleurrondjes die naar andere producten linken komen als colorSlot van de server.
// Op een telefoon verschijnt onderaan een vaste bestelbalk zodra de bestelknop uit beeld is.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { attributeOrder, optionLabel, variantText } from "@/lib/catalog/format";
import type { Product, Variation } from "@/lib/catalog/types";
import { cart } from "@/lib/cart-store";
import { formatEur, formatSrd, formatUsd, usdCentsToEur, usdCentsToSrd } from "@/lib/money";
import { MinusIcon, PlusIcon } from "../Icons";
import { VARIANT_IMAGE_EVENT } from "./Gallery";

export interface PurchaseProduct extends Pick<Product, "id" | "slug" | "type" | "priceCents" | "regularPriceCents" | "stockStatus" | "variations"> {
  /** Naam in de winkelmand: "Jersey hoeslaken". */
  displayName: string;
  /** Kleur van dit product binnen de familie ("Wit"), of leeg. */
  color: string;
  image: string | null;
}

const LABEL: Record<string, string> = { Maat: "Kies je maat", Aantal: "Hoeveel?", Waarde: "Kies de waarde", Kleur: "Kies je kleur" };

/** Begint de keuze leeg? Bij maten ja (een verkeerde maat is erger dan één tik extra), anders de eerste die er is. */
function initialChoice(variations: Variation[], names: string[]): Record<string, string> {
  const choice: Record<string, string> = {};
  for (const name of names) {
    const values = [...new Set(variations.map((v) => v.attributes[name]))];
    if (values.length === 1) choice[name] = values[0];
    else if (name !== "Maat") {
      const first = variations.find((v) => v.stockStatus !== "outofstock") ?? variations[0];
      choice[name] = first.attributes[name];
    }
  }
  return choice;
}

export function ProductPurchase({ product, colorSlot }: { product: PurchaseProduct; colorSlot?: ReactNode }) {
  const names = useMemo(() => attributeOrder([...new Set(product.variations.flatMap((v) => Object.keys(v.attributes)))]), [product.variations]);
  const [choice, setChoice] = useState(() => initialChoice(product.variations, names));
  const [qty, setQty] = useState(1);
  const [hint, setHint] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const [barVisible, setBarVisible] = useState(false);

  const variation = product.type === "variable" ? (product.variations.find((v) => names.every((n) => v.attributes[n] === choice[n])) ?? null) : null;
  const ready = product.type === "simple" || variation !== null;
  const price = variation?.priceCents ?? product.priceCents;
  const regular = variation ? variation.regularPriceCents : product.regularPriceCents;
  const stock = variation?.stockStatus ?? (product.type === "simple" ? product.stockStatus : null);
  const soldOut = stock === "outofstock" || product.stockStatus === "outofstock";
  const prices = product.variations.map((v) => v.priceCents);
  const showFrom = !ready && new Set(prices).size > 1;

  useEffect(() => {
    if (variation?.image) window.dispatchEvent(new CustomEvent(VARIANT_IMAGE_EVENT, { detail: variation.image }));
  }, [variation?.image]);

  useEffect(() => {
    const el = button.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setBarVisible(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const add = () => {
    if (!ready) {
      setHint(true);
      document.getElementById("keuze-Maat")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (soldOut) return;
    const attrs = variation ? { ...variation.attributes } : {};
    cart.add([
      {
        productId: product.id,
        variationId: variation?.id ?? 0,
        qty,
        name: product.displayName,
        variant: [product.color, variantText(attrs)].filter(Boolean).join(", "),
        image: variation?.image ?? product.image,
        priceCents: price,
        href: `/product/${product.slug}`,
      },
    ]);
  };

  const buttonText = soldOut ? "Tijdelijk uitverkocht" : stock === "onbackorder" ? "Pre-order plaatsen" : "In winkelmand";

  return (
    <div>
      <div className="tabular-nums" aria-live="polite">
        <p className="flex items-baseline gap-3">
          {showFrom && <span className="text-lg text-muted">Vanaf</span>}
          <span className="font-display text-[2.25rem] leading-none">{formatUsd(showFrom ? Math.min(...prices) : price)}</span>
          {ready && regular != null && regular > price && <span className="text-lg text-muted line-through">{formatUsd(regular)}</span>}
        </p>
        <p className="mt-1.5 text-lg text-muted">
          {formatSrd(usdCentsToSrd(showFrom ? Math.min(...prices) : price))} of {formatEur(usdCentsToEur(showFrom ? Math.min(...prices) : price))}
        </p>
      </div>

      {colorSlot}

      {product.type === "variable" &&
        names.map((name) => {
          const values = [...new Set(product.variations.map((v) => v.attributes[name]))];
          if (values.length < 2 && name !== "Maat") return null;
          const others = names.filter((n) => n !== name);
          const varFor = (value: string) => product.variations.find((v) => v.attributes[name] === value && others.every((n) => !choice[n] || v.attributes[n] === choice[n]));
          const pricesDiffer = new Set(values.map((val) => varFor(val)?.priceCents)).size > 1;
          return (
            <fieldset key={name} id={`keuze-${name}`} className="mt-7 scroll-mt-24">
              <legend className="mb-3 text-lg font-bold">
                {LABEL[name] ?? name}
                {hint && !choice[name] && <span className="ml-2 font-bold text-accent">Kies eerst een {name.toLowerCase()}</span>}
              </legend>
              <div className={`grid gap-3 ${values.length > 2 || values.some((v) => optionLabel(v).main.length > 14) ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2"}`}>
                {values.map((value) => {
                  const v = varFor(value);
                  const out = !v || v.stockStatus === "outofstock";
                  const { main, note } = optionLabel(value);
                  return (
                    <label key={value} className="tile min-h-16 flex-col justify-center px-4 py-3">
                      <input
                        type="radio"
                        name={name}
                        value={value}
                        checked={choice[name] === value}
                        onChange={() => {
                          setChoice((c) => ({ ...c, [name]: value }));
                          setHint(false);
                        }}
                        className="sr-only"
                      />
                      <span className="flex items-baseline justify-between gap-3">
                        <span className={`text-lg font-bold ${out ? "text-muted line-through decoration-1" : ""}`}>{main}</span>
                        {pricesDiffer && v && <span className="tabular-nums text-muted">{formatUsd(v.priceCents)}</span>}
                      </span>
                      {(note || out) && <span className="text-muted">{out ? "Tijdelijk uitverkocht" : note}</span>}
                      {v?.stockStatus === "onbackorder" && <span className="text-muted">Pre-order</span>}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}

      <div className="mt-7 flex gap-3">
        <div className="flex h-14 shrink-0 items-center rounded-full border border-edge" role="group" aria-label="Aantal">
          <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label="Eén minder" className="grid h-14 w-12 place-items-center rounded-full disabled:opacity-30">
            <MinusIcon className="h-4 w-4" />
          </button>
          <span aria-live="polite" className="w-7 text-center text-lg font-bold tabular-nums">
            {qty}
          </span>
          <button type="button" onClick={() => setQty((q) => Math.min(20, q + 1))} aria-label="Eén meer" className="grid h-14 w-12 place-items-center rounded-full">
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>
        <button ref={button} type="button" onClick={add} disabled={ready && soldOut} className="btn-cta h-14 flex-1 px-5 text-lg">
          {buttonText}
        </button>
      </div>

      {barVisible && !soldOut && (
        <div data-buybar className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-bar motion-safe:animate-[bar-in_0.25s_var(--ease-out-expo)] lg:hidden">
          <div className="flex items-center gap-3">
            <p className="min-w-0 flex-1 leading-tight tabular-nums">
              <span className="block truncate font-bold">{product.displayName}</span>
              <span className="text-muted">
                {formatUsd(price)} · {formatSrd(usdCentsToSrd(price))}
              </span>
            </p>
            <button type="button" onClick={add} className="btn-cta h-12 shrink-0 px-5">
              {ready ? "In winkelmand" : "Kies je maat"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
