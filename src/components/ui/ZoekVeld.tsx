import { SearchIcon } from "../Icons";

/** Zoekveld als pil. Een gewoon formulier naar /zoeken, dus het werkt ook zonder JavaScript. */
export function ZoekVeld({ id, beginTekst = "", className = "" }: { id: string; beginTekst?: string; className?: string }) {
  return (
    <form action="/zoeken" role="search" className={className}>
      <label htmlFor={id} className="sr-only">
        Zoek een product
      </label>
      <div className="relative">
        <input id={id} name="q" type="search" enterKeyHint="search" defaultValue={beginTekst} placeholder="Zoek een product" className="veld rounded-full! pl-6! pr-13! placeholder:text-muted" />
        <button aria-label="Zoeken" className="absolute right-1.25 top-1.25 grid size-9.5 place-items-center rounded-full bg-sand after:absolute after:-inset-1 focus-visible:rounded-full muis:bg-sand-deep">
          <SearchIcon className="size-5" />
        </button>
      </div>
    </form>
  );
}
