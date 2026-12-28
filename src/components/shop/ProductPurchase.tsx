"use client";
// Het koopgedeelte van elke productpagina: prijs, keuzes (maat, aantal, waarde, kleur binnen het product), aantal en
// de bestelknop. De kleurrondjes die naar andere producten linken komen als colorSlot van de server.
// Op een telefoon verschijnt onderaan een vaste bestelbalk zodra de bestelknop uit beeld is.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { attributeOrder, optionLabel, variantText } from "@/lib/catalog/format";
import type { Product, Variation } from "@/lib/catalog/types";
import { cart } from "@/lib/cart-store";
import { formatEur, formatSrd, formatUsd, usdCentsToEur, usdCentsToSrd } from "@/lib/money";
import { CheckIcon, InfoIcon, MinusIcon, PinIcon, PlusIcon } from "../Icons";
import { VARIANT_IMAGE_EVENT } from "./Gallery";
import { SelectField } from "../SelectField";
import { SizeGuide } from "./SizeGuide";
import { sizeRows } from "@/lib/size-match";
import type { Preorder } from "@/config/extras";

export interface PurchaseProduct extends Pick<Product, "id" | "slug" | "type" | "priceCents" | "regularPriceCents" | "stockStatus" | "variations"> {
  /** Naam in de winkelmand: "Jersey hoeslaken". */
  displayName: string;
  /** Kleur van dit product binnen de familie ("Wit"), of leeg. */
  color: string;
  image: string | null;
}

const LABEL: Record<string, string> = { Maat: "Kies je maat", Aantal: "Hoeveel?", Waarde: "Kies de waarde", Kleur: "Kies je kleur" };

/** Standaard de eerste keuze die op voorraad is: bij maten de kleinste (eigenaar, 14 december). */
function initialChoice(variations: Variation[], names: string[]): Record<string, string> {
  const choice: Record<string, string> = {};
  for (const name of names) {
    const values = [...new Set(variations.map((v) => v.attributes[name]))];
    if (values.length === 1) choice[name] = values[0];
    else {
      const first = variations.find((v) => v.stockStatus !== "outofstock") ?? variations[0];
      choice[name] = first.attributes[name];
    }
  }
  return choice;
}

export function ProductPurchase({
  product,
  colorSlot,
  sizeGuide,
  preorder,
}: {
  product: PurchaseProduct;
  colorSlot?: ReactNode;
  /** Maathulp bij de maatkeuze: `sheet` voor hoeslaken en lakenset, `duvet` voor dekbed en overtrek. */
  sizeGuide?: "sheet" | "duvet";
  /** Gegevens van de pre-order (verwachte levering, percentage gereserveerd) als het product nog niet binnen is. */
  preorder?: Preorder;
}) {
  const names = useMemo(() => attributeOrder([...new Set(product.variations.flatMap((v) => Object.keys(v.attributes)))]), [product.variations]);
  const [choice, setChoice] = useState(() => initialChoice(product.variations, names));
  const [qty, setQty] = useState(1);
  const pick = (next: (c: Record<string, string>) => Record<string, string>) => {
    touched.current = true;
    setChoice(next);
  };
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

  const guideRows = useMemo(() => (sizeGuide ? sizeRows(sizeGuide, [...new Set(product.variations.map((v) => v.attributes.Maat).filter(Boolean))].map((value) => ({ value, ...optionLabel(value) }))) : []), [sizeGuide, product.variations]);
  const isPreorder = !soldOut && (stock ?? product.stockStatus) === "onbackorder";

  // Pas na een keuze van de klant: bij het laden blijft de hoofdfoto staan (anders verspringt de galerij en laadt de
  // grootste foto van de pagina te laat).
  const touched = useRef(false);
  useEffect(() => {
    if (touched.current && variation?.image) window.dispatchEvent(new CustomEvent(VARIANT_IMAGE_EVENT, { detail: variation.image }));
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
        variant: variantText(attrs),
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
          // Aantal (1, 2 of 4 kussens): tegels met de prijs erbij, zodat het voordeel van meer stuks direct zichtbaar is.
          if (name === "Aantal") {
            const single = varFor(values[0]);
            return (
              <fieldset key={name} id={`keuze-${name}`} className="mt-7 scroll-mt-24">
                <legend className="mb-2.5 font-bold">{LABEL[name]}</legend>
                <div className="grid gap-2.5">
                  {values.map((value) => {
                    const v = varFor(value);
                    const out = !v || v.stockStatus === "outofstock";
                    const { main, note } = optionLabel(value);
                    const pieces = Number(/^\d+/.exec(main)?.[0] ?? 1);
                    const saving = v && single && pieces > 1 ? single.priceCents * pieces - v.priceCents : 0;
                    const picked = choice[name] === value;
                    return (
                      <label key={value} className={`flex min-h-16 items-center gap-3.5 rounded-xl border px-4 py-3 transition-colors duration-150 ${out ? "opacity-50" : "cursor-pointer"} ${picked ? "border-selected bg-selected-tint shadow-[inset_0_0_0_1px_var(--color-selected)]" : "border-edge hover:border-field"}`}>
                        <input type="radio" name={`keuze-${name}`} value={value} checked={picked} disabled={out} onChange={() => pick((c) => ({ ...c, [name]: value }))} className="peer sr-only" />
                        <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink ${picked ? "border-selected" : "border-field"}`}>
                          {picked && <span className="h-3 w-3 rounded-full bg-selected" />}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">
                          <span className="block font-bold">{main}</span>
                          {(note || out) && <span className="text-muted">{out ? "Uitverkocht" : note}</span>}
                        </span>
                        {v && (
                          <span className="shrink-0 text-right leading-snug tabular-nums">
                            <span className="block font-bold">{formatUsd(v.priceCents)}</span>
                            {saving > 0 && <span className="rounded-full bg-action px-2 py-0.5 text-sm font-bold">Bespaar {formatUsd(saving)}</span>}
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            );
          }
          return (
            <div key={name} id={`keuze-${name}`} className="mt-7 scroll-mt-24">
              <SelectField
                id={`keuze-${name.toLowerCase()}`}
                label={LABEL[name] ?? name}
                value={choice[name] ?? ""}
                placeholderShown={!choice[name]}
                onChange={(value) => {
                  pick((c) => ({ ...c, [name]: value }));
                  setHint(false);
                }}
                options={[
                  ...(choice[name] ? [] : [{ value: "", label: `Kies een ${name.toLowerCase()}`, disabled: true }]),
                  ...values.map((value) => {
                    const v = varFor(value);
                    const out = !v || v.stockStatus === "outofstock";
                    const { main, note } = optionLabel(value);
                    const extra = [note, pricesDiffer && v ? formatUsd(v.priceCents) : "", out ? "uitverkocht" : v?.stockStatus === "onbackorder" ? "pre-order" : ""].filter(Boolean).join(", ");
                    return { value, label: extra ? `${main} (${extra})` : main, disabled: out };
                  }),
                ]}
              />
              {hint && !choice[name] && <p className="mt-2 font-semibold text-accent">Kies eerst een {name.toLowerCase()}</p>}
              {name === "Maat" && guideRows.length > 0 && (
                <div className="mt-1.5 flex items-center gap-3 text-muted">
                  <SizeGuide rows={guideRows} value={choice.Maat ?? ""} onPick={(size) => pick((c) => ({ ...c, Maat: size }))} soldOut={(size) => !product.variations.some((v) => v.attributes.Maat === size && v.stockStatus !== "outofstock")} topic={`de maat van de ${product.displayName}`} />
                  Niet zeker van je maat?
                </div>
              )}
            </div>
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

      {/* Pre-order: balk met het percentage dat al gereserveerd is (cijfer van de eigenaar), oranje vanaf 70%, rood vanaf 80%. */}
      {isPreorder && preorder?.reservedPercent != null && (
        <div className="mt-4">
          <p className={`font-bold ${preorder.reservedPercent >= 80 ? "text-accent" : ""}`}>Al {preorder.reservedPercent}% van de voorraad gereserveerd</p>
          <div role="img" aria-label={`${preorder.reservedPercent}% gereserveerd`} className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand-deep">
            <div className={`h-full rounded-full ${preorder.reservedPercent >= 80 ? "bg-accent" : preorder.reservedPercent >= 70 ? "bg-warn" : "bg-field"}`} style={{ width: `${preorder.reservedPercent}%` }} />
          </div>
        </div>
      )}
      {!soldOut && (
        <div className="mt-4 grid gap-1">
          <p className="flex items-start gap-2.5">
            <InfoIcon className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
            {isPreorder ? (
              <span>
                {/* Gewoon Nederlands vóór het vakwoord: niet iedereen weet wat een pre-order is. */}
                <strong>Nog niet op voorraad{preorder ? `. Verwacht ${preorder.expected}` : ""}.</strong> We nemen contact met je op zodra het binnen is. Je boekt het bedrag na het bestellen zelf over.
              </span>
            ) : (
              <span>
                <strong>Online bestellen is reserveren.</strong> Je boekt het bedrag daarna zelf over.
              </span>
            )}
          </p>
          {!isPreorder && (
            <p className="flex items-start gap-2.5">
              <PinIcon className="mt-0.5 h-5 w-5 shrink-0 text-muted" />
              <span>
                <strong>Ophalen</strong> in Hermitage Mall, of op zaterdag bezorgd in Paramaribo.
              </span>
            </p>
          )}
        </div>
      )}

      {barVisible && !soldOut && (
        <div data-buybar className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-bar motion-safe:animate-[bar-in_0.25s_var(--ease-out-expo)]">
          <div className="mx-auto flex max-w-(--container-shell) items-center gap-3 lg:gap-6 lg:px-6">
            <p className="min-w-0 flex-1 leading-tight tabular-nums">
              <span className="block truncate font-bold">{product.displayName}</span>
              <span className="text-muted lg:hidden">
                {formatUsd(price)} · {formatSrd(usdCentsToSrd(price))}
              </span>
              {/* Op desktop is er ruimte voor de drie zekerheden naast de naam. */}
              <span className="mt-0.5 flex gap-5 text-muted max-lg:hidden">
                {["Gratis ophalen in Hermitage Mall", "Zaterdag bezorgd in Paramaribo", "Betalen per bank of in de winkel"].map((t) => (
                  <span key={t} className="flex items-center gap-1.5">
                    <CheckIcon className="h-4 w-4 text-ok" />
                    {t}
                  </span>
                ))}
              </span>
            </p>
            <p className="shrink-0 text-right leading-tight tabular-nums max-lg:hidden">
              <span className="block text-lg font-bold">{formatUsd(price)}</span>
              <span className="text-muted">{formatSrd(usdCentsToSrd(price))}</span>
            </p>
            <button type="button" onClick={add} className="btn-cta h-12 shrink-0 px-5 lg:px-8">
              {ready ? buttonText : "Kies je maat"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
