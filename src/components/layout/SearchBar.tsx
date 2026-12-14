// Zoekveld: een gewoon formulier naar /zoeken, werkt zonder JavaScript.
import { SearchIcon } from "../Icons";

export function SearchBar({ defaultValue = "", className = "" }: { defaultValue?: string; className?: string }) {
  return (
    <form action="/zoeken" role="search" className={`relative ${className}`}>
      <label htmlFor="zoek" className="sr-only">Zoek in de winkel</label>
      <input
        id="zoek"
        name="q"
        type="search"
        defaultValue={defaultValue}
        placeholder="Zoek bijvoorbeeld hoeslaken of dekbed"
        className="h-12 w-full rounded-full border border-edge bg-paper pl-5 pr-14 text-base placeholder:text-muted/80 focus:border-ink"
      />
      <button aria-label="Zoeken" className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-full bg-ink text-paper">
        <SearchIcon className="h-5 w-5" />
      </button>
    </form>
  );
}
