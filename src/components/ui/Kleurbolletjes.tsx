import type { Kleur } from "@/lib/view/types";

/** Kleine kleurbolletjes op een kaart: 20 breed met 8 ertussen. Past de rij niet, dan staat erachter hoeveel er nog zijn. */
export function Kleurbolletjes({ kleuren, max = 6 }: { kleuren: Kleur[]; max?: number }) {
  if (kleuren.length === 0) return null;
  const rest = kleuren.length - max;
  return (
    <ul className="flex h-5 items-center gap-2" aria-label="Kleuren">
      {kleuren.slice(0, max).map((k) => (
        <li key={k.naam} className="relative size-5 overflow-hidden rounded-full inset-ring inset-ring-dot-edge" style={{ backgroundColor: k.hex }}>
          <span className="sr-only">
            {k.naam}
            {k.uitverkocht ? ", uitverkocht" : ""}
          </span>
          {k.uitverkocht && (
            <svg aria-hidden="true" viewBox="0 0 20 20" className="absolute inset-0 size-full">
              <path d="M3 17 17 3" className="stroke-paper" strokeWidth="4.5" />
              <path d="M3 17 17 3" className="stroke-ink" strokeWidth="1.5" />
            </svg>
          )}
        </li>
      ))}
      {rest > 0 && <li className="letter-klein text-muted">+{rest}</li>}
    </ul>
  );
}
