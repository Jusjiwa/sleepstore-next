"use client";
// Raster van een categorie met filters op kleur en maat, "alleen op voorraad" en sorteren. Alleen React, geen
// bibliotheek: de lijst is klein en staat al in de pagina, dus filteren gebeurt direct in de browser.
// De keuzes staan ook in het adres (?kleur=Wit&maat=...), zodat terugknop en een gedeelde link kloppen.
import { useEffect, useMemo, useState } from "react";
import { GROUP_HEX, sortSizes, type CardData } from "@/lib/catalog/card";
import { CheckIcon } from "../Icons";
import { ProductCard } from "./FamilyCard";

type Sort = "aanbevolen" | "prijs-laag" | "prijs-hoog";
const SORTS: { value: Sort; label: string }[] = [
  { value: "aanbevolen", label: "Aanbevolen" },
  { value: "prijs-laag", label: "Prijs laag naar hoog" },
  { value: "prijs-hoog", label: "Prijs hoog naar laag" },
];

const chip = (active: boolean) => `flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 transition-colors duration-150 ${active ? "border-ink bg-ink text-paper" : "border-edge bg-paper hover:border-ink"}`;

function readUrl() {
  const q = new URLSearchParams(window.location.search);
  const sort = q.get("sorteer") as Sort | null;
  return { color: q.get("kleur") ?? "", size: q.get("maat") ?? "", stock: q.get("voorraad") === "1", sort: SORTS.some((s) => s.value === sort) ? sort! : ("aanbevolen" as Sort) };
}

export function CategoryGrid({ cards, label }: { cards: CardData[]; label: string }) {
  const [color, setColor] = useState("");
  const [size, setSize] = useState("");
  const [stock, setStock] = useState(false);
  const [sort, setSort] = useState<Sort>("aanbevolen");

  // De keuzes uit het adres overnemen (na het laden en bij de terugknop).
  useEffect(() => {
    const apply = () => {
      const u = readUrl();
      setColor(u.color);
      setSize(u.size);
      setStock(u.stock);
      setSort(u.sort);
    };
    apply();
    window.addEventListener("popstate", apply);
    return () => window.removeEventListener("popstate", apply);
  }, []);

  const update = (next: { color?: string; size?: string; stock?: boolean; sort?: Sort }) => {
    const state = { color, size, stock, sort, ...next };
    setColor(state.color);
    setSize(state.size);
    setStock(state.stock);
    setSort(state.sort);
    const q = new URLSearchParams();
    if (state.color) q.set("kleur", state.color);
    if (state.size) q.set("maat", state.size);
    if (state.stock) q.set("voorraad", "1");
    if (state.sort !== "aanbevolen") q.set("sorteer", state.sort);
    const query = q.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  const colors = useMemo(() => Object.keys(GROUP_HEX).filter((g) => cards.some((c) => c.colors.some((x) => x.group === g))), [cards]);
  const sizes = useMemo(() => sortSizes(cards.flatMap((c) => c.colors.flatMap((x) => x.sizes))), [cards]);

  const shown = useMemo(() => {
    const list = cards.flatMap((card) => {
      // Welke kleuren van dit product passen bij de filters? De eerste die past (liefst op voorraad) komt op de kaart.
      const fits = card.colors
        .map((c, i) => ({ c, i }))
        .filter(({ c }) => (!color || c.group === color) && (!size || c.sizes.includes(size)) && (!stock || c.inStock));
      if (fits.length === 0) return [];
      const filtered = Boolean(color || size || stock);
      const pick = filtered ? (fits.find((f) => f.c.inStock) ?? fits[0]).i : card.lead;
      return [{ card, show: pick, available: card.colors[pick].inStock }];
    });
    if (sort === "prijs-laag") list.sort((a, b) => a.card.priceFromCents - b.card.priceFromCents);
    else if (sort === "prijs-hoog") list.sort((a, b) => b.card.priceFromCents - a.card.priceFromCents);
    else list.sort((a, b) => Number(b.available) - Number(a.available));
    return list;
  }, [cards, color, size, stock, sort]);

  const active = Boolean(color || size || stock);
  const hasFilters = colors.length > 1 || sizes.length > 1 || cards.some((c) => !c.inStock);

  return (
    <section className="shell pb-6 pt-6" aria-label={label}>
      {hasFilters && (
        <div className="grid gap-3 border-y border-line py-4">
          {colors.length > 1 && (
            <div role="group" aria-label="Filter op kleur" className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <span className="w-14 shrink-0 text-muted">Kleur</span>
              {colors.map((g) => (
                <button key={g} type="button" aria-pressed={color === g} onClick={() => update({ color: color === g ? "" : g })} className={chip(color === g)}>
                  <span aria-hidden="true" className="h-5 w-5 rounded-full border border-black/15" style={{ background: GROUP_HEX[g] }} />
                  {g}
                </button>
              ))}
            </div>
          )}
          {sizes.length > 1 && (
            <div role="group" aria-label="Filter op maat" className="scrollbar-none -mx-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <span className="w-14 shrink-0 text-muted">Maat</span>
              {sizes.map((s) => (
                <button key={s} type="button" aria-pressed={size === s} onClick={() => update({ size: size === s ? "" : s })} className={`${chip(size === s)} tabular-nums`}>
                  {s.replace(/ cm$/, "")}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={stock} onChange={(e) => update({ stock: e.target.checked })} className="peer sr-only" />
              <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-md border border-field text-transparent peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-selected">
                <CheckIcon className="h-4 w-4" />
              </span>
              Alleen op voorraad
            </label>
            <label className="ml-auto flex items-center gap-2">
              <span className="text-muted max-sm:sr-only">Sorteer</span>
              <select value={sort} onChange={(e) => update({ sort: e.target.value as Sort })} className="h-11 rounded-full border border-edge bg-paper px-4 pr-9">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
      <p className="mb-5 mt-5 flex min-h-11 flex-wrap items-center gap-x-4 text-muted" aria-live="polite">
        {shown.length === 1 ? "1 product" : `${shown.length} producten`}
        {active && (
          <button type="button" onClick={() => update({ color: "", size: "", stock: false })} className="min-h-11 text-ink underline underline-offset-4">
            Wis filters
          </button>
        )}
      </p>
      {shown.length > 0 ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 lg:grid-cols-4">
          {shown.map(({ card, show }, i) => (
            <li key={card.slug}>
              <ProductCard card={card} show={show} priority={i < 2} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-sand p-6 text-lg">Geen producten met deze keuze. Kies een andere kleur of maat, of wis de filters.</p>
      )}
    </section>
  );
}
