"use client";
// Raster van een categorie. Op desktop staan de filters links naast de producten; op een telefoon achter de knop
// "Filters", in een blad dat van onderen inschuift. Filters op kleur, maat en voorraad, meer keuzes tegelijk mogelijk.
// Alleen React, geen bibliotheek: de lijst is klein en staat al in de pagina, dus filteren gebeurt direct in de browser.
// De keuzes staan ook in het adres (?kleur=Wit,Blauw&maat=...), zodat terugknop en een gedeelde link kloppen.
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { GROUP_HEX, sortSizes, type CardData } from "@/lib/catalog/card";
import { CheckIcon, CloseIcon } from "../Icons";
import { Heading } from "../Heading";
import { ProductCard } from "./FamilyCard";

type Sort = "aanbevolen" | "best-verkocht" | "nieuw" | "prijs-laag" | "prijs-hoog";
const SORTS: { value: Sort; label: string }[] = [
  { value: "aanbevolen", label: "Aanbevolen" },
  { value: "best-verkocht", label: "Best verkocht" },
  { value: "nieuw", label: "Nieuw" },
  { value: "prijs-laag", label: "Prijs laag naar hoog" },
  { value: "prijs-hoog", label: "Prijs hoog naar laag" },
];

interface State {
  colors: string[];
  sizes: string[];
  stock: boolean;
  sort: Sort;
}
const EMPTY: State = { colors: [], sizes: [], stock: false, sort: "aanbevolen" };

const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);
function readUrl(): State {
  const q = new URLSearchParams(window.location.search);
  const sort = q.get("sorteer") as Sort | null;
  return { colors: list(q.get("kleur")), sizes: list(q.get("maat")), stock: q.get("voorraad") === "1", sort: SORTS.some((s) => s.value === sort) ? sort! : "aanbevolen" };
}
const toggle = (items: string[], value: string) => (items.includes(value) ? items.filter((v) => v !== value) : [...items, value]);

/** Eén keuze in een filtergroep: een groot tikvlak met een vinkje, zoals in de rest van de site. */
function Check({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-field text-transparent peer-checked:border-ink peer-checked:bg-ink peer-checked:text-paper peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-selected">
        <CheckIcon className="h-4 w-4" />
      </span>
      {children}
    </label>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line py-4">
      <legend className="float-left mb-1 w-full font-bold">{title}</legend>
      <div className="clear-both">{children}</div>
    </fieldset>
  );
}

export function CategoryGrid({ cards, label }: { cards: CardData[]; label: string }) {
  const [state, setState] = useState<State>(EMPTY);
  const sheet = useRef<HTMLDialogElement>(null);

  // De keuzes uit het adres overnemen (na het laden en bij de terugknop).
  useEffect(() => {
    const apply = () => setState(readUrl());
    apply();
    window.addEventListener("popstate", apply);
    return () => window.removeEventListener("popstate", apply);
  }, []);

  const update = (next: Partial<State>) => {
    const s = { ...state, ...next };
    setState(s);
    const q = new URLSearchParams();
    if (s.colors.length) q.set("kleur", s.colors.join(","));
    if (s.sizes.length) q.set("maat", s.sizes.join(","));
    if (s.stock) q.set("voorraad", "1");
    if (s.sort !== "aanbevolen") q.set("sorteer", s.sort);
    const query = q.toString();
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  };

  const colors = useMemo(() => Object.keys(GROUP_HEX).filter((g) => cards.some((c) => c.colors.some((x) => x.group === g))), [cards]);
  const sizes = useMemo(() => sortSizes(cards.flatMap((c) => c.colors.flatMap((x) => x.sizes))), [cards]);

  const shown = useMemo(() => {
    const { colors: fc, sizes: fs, stock, sort } = state;
    const filtered = fc.length > 0 || fs.length > 0 || stock;
    const out = cards.flatMap((card, order) => {
      // Welke kleuren van dit product passen bij de filters? De eerste die past (liefst op voorraad) komt op de kaart.
      const fits = card.colors.map((c, i) => ({ c, i })).filter(({ c }) => (!fc.length || fc.includes(c.group)) && (!fs.length || c.sizes.some((s) => fs.includes(s))) && (!stock || c.inStock));
      if (fits.length === 0) return [];
      const pick = filtered ? (fits.find((f) => f.c.inStock) ?? fits[0]).i : card.lead;
      return [{ card, show: pick, available: card.colors[pick].inStock, order }];
    });
    const by: Record<Sort, (a: (typeof out)[number], b: (typeof out)[number]) => number> = {
      aanbevolen: () => 0,
      "best-verkocht": (a, b) => b.card.sales - a.card.sales,
      nieuw: (a, b) => Number(b.card.isNew) - Number(a.card.isNew),
      "prijs-laag": (a, b) => a.card.priceFromCents - b.card.priceFromCents,
      "prijs-hoog": (a, b) => b.card.priceFromCents - a.card.priceFromCents,
    };
    // Wat te bestellen is staat altijd voor wat uitverkocht is; daarbinnen de gekozen volgorde.
    return out.sort((a, b) => Number(b.available) - Number(a.available) || by[sort](a, b) || a.order - b.order);
  }, [cards, state]);

  const count = state.colors.length + state.sizes.length + Number(state.stock);
  const hasFilters = colors.length > 1 || sizes.length > 1 || cards.some((c) => !c.inStock);
  const total = shown.length === 1 ? "1 product" : `${shown.length} producten`;
  const clear = () => update({ colors: [], sizes: [], stock: false });

  const filters = (
    <>
      {colors.length > 1 && (
        <Group title="Kleur">
          {colors.map((g) => (
            <Check key={g} checked={state.colors.includes(g)} onChange={() => update({ colors: toggle(state.colors, g) })}>
              <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-full border border-black/15" style={{ background: GROUP_HEX[g] }} />
              {g}
            </Check>
          ))}
        </Group>
      )}
      {sizes.length > 1 && (
        <Group title="Maat">
          {sizes.map((s) => (
            <Check key={s} checked={state.sizes.includes(s)} onChange={() => update({ sizes: toggle(state.sizes, s) })}>
              <span className="tabular-nums">{s}</span>
            </Check>
          ))}
        </Group>
      )}
      <Group title="Voorraad">
        <Check checked={state.stock} onChange={() => update({ stock: !state.stock })}>
          Alleen op voorraad
        </Check>
      </Group>
    </>
  );

  const sortSelect = (
    <label className="flex min-w-0 items-center gap-3">
      <span className="text-muted max-lg:sr-only">Sorteer op</span>
      <select value={state.sort} onChange={(e) => update({ sort: e.target.value as Sort })} className="h-12 min-w-0 max-w-full rounded-full border border-edge bg-paper pl-5 pr-9 max-lg:w-full">
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section className={`shell pb-6 pt-8 lg:pt-10 ${hasFilters ? "lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:gap-10" : ""}`} aria-label={label}>
      {hasFilters && (
        <aside aria-label="Filters" className="scrollbar-soft max-lg:hidden lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:self-start lg:overflow-y-auto lg:pr-2">
          <div className="flex h-12 items-center justify-between">
            <Heading as="h2" className="text-2xl">Filter op</Heading>
            {count > 0 && (
              <button type="button" onClick={clear} className="min-h-11 underline underline-offset-4">
                Wis filters
              </button>
            )}
          </div>
          <div className="mt-4">{filters}</div>
        </aside>
      )}
      <div>
        <div className="grid grid-cols-2 gap-3 lg:flex lg:h-12 lg:items-center lg:justify-between">
          {hasFilters && (
            <button type="button" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog" className="flex h-12 items-center justify-center gap-2 rounded-full border border-edge px-5 font-semibold lg:hidden">
              Filters
              {count > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-sm text-paper tabular-nums">{count}</span>}
            </button>
          )}
          <p className="text-muted max-lg:order-last max-lg:col-span-2" aria-live="polite">
            {total} gevonden
            {count > 0 && (
              <button type="button" onClick={clear} className="ml-4 min-h-11 text-ink underline underline-offset-4 lg:hidden">
                Wis filters
              </button>
            )}
          </p>
          <div className={hasFilters ? "" : "max-lg:col-span-2"}>{sortSelect}</div>
        </div>
        {shown.length > 0 ? (
          <ul className={`mt-5 grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 ${hasFilters ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
            {shown.map(({ card, show }, i) => (
              <li key={card.slug}>
                <ProductCard card={card} show={show} priority={i < 2} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-5 rounded-2xl bg-sand p-6 text-lg">Geen producten met deze keuze. Kies een andere kleur of maat, of wis de filters.</p>
        )}
      </div>

      {hasFilters && (
        <dialog ref={sheet} className="popup popup-narrow popup-sheet" aria-label="Filters" onClick={(e) => e.target === sheet.current && sheet.current?.close()}>
          <header className="flex shrink-0 items-center justify-between border-b border-line py-3 pl-5 pr-3">
            <Heading as="h2" className="text-2xl">Filter op</Heading>
            <button type="button" onClick={() => sheet.current?.close()} aria-label="Sluiten" className="grid h-12 w-12 place-items-center rounded-full hover:bg-sand">
              <CloseIcon />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 [&>fieldset:first-child]:border-t-0">{filters}</div>
          <footer className="flex shrink-0 gap-3 border-t border-line px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            {count > 0 && (
              <button type="button" onClick={clear} className="btn-outline h-14 px-5">
                Wis
              </button>
            )}
            <button type="button" onClick={() => sheet.current?.close()} className="btn-cta h-14 flex-1 px-5">
              Toon {total}
            </button>
          </footer>
        </dialog>
      )}
    </section>
  );
}
