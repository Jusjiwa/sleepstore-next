"use client";
import { useRef, useState, type RefObject } from "react";
import { SearchIcon } from "../Icons";

/**
 * Zoekveld als pil. Een gewoon formulier naar /zoeken, dus het werkt ook zonder JavaScript. Met onWaarde kijkt een
 * ander onderdeel mee tijdens het typen.
 */
export function ZoekVeld({ id, beginTekst = "", className = "", onWaarde, veld }: { id: string; beginTekst?: string; className?: string; onWaarde?: (tekst: string) => void; veld?: RefObject<HTMLInputElement | null> }) {
  const eigen = useRef<HTMLInputElement>(null);
  const invoer = veld ?? eigen;
  const [tekst, setTekst] = useState(beginTekst);
  const zet = (nieuw: string) => {
    setTekst(nieuw);
    onWaarde?.(nieuw);
  };
  return (
    <form action="/zoeken" role="search" className={className}>
      <label htmlFor={id} className="sr-only">
        Zoek een product
      </label>
      <div className="relative">
        <input
          ref={invoer}
          id={id}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={80}
          value={tekst}
          onChange={(e) => zet(e.target.value)}
          placeholder="Zoek een product"
          className={`veld rounded-full! pl-6! placeholder:text-muted focus:border-ink! [&::-webkit-search-cancel-button]:hidden ${tekst ? "pr-28!" : "pr-13!"}`}
        />
        {tekst && (
          <button
            type="button"
            onClick={() => {
              zet("");
              invoer.current?.focus();
            }}
            className="letter-klein streep absolute right-13 top-0.5 h-11 px-2 text-muted muis:text-ink"
          >
            Wissen
          </button>
        )}
        <button aria-label="Zoeken" className="absolute right-1.25 top-1.25 grid size-9.5 place-items-center rounded-full bg-sand after:absolute after:-inset-1 focus-visible:rounded-full muis:bg-sand-deep">
          <SearchIcon className="size-5" />
        </button>
      </div>
    </form>
  );
}
