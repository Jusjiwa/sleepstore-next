"use client";
import { CheckIcon, DeelIcon } from "../Icons";
import { useKopieer } from "./Bankgegevens";

/** Kopieert de link waarmee iemand anders kan betalen. Niet tonen zodra er een bewijs binnen is. */
export function BetaalLink({ url }: { /** Volledig adres van de betaalpagina voor iemand anders. */ url: string }) {
  const [stand, kopieer] = useKopieer();
  return (
    <p className="letter-klein flex min-h-11 flex-wrap items-center gap-x-4">
      <button type="button" onClick={() => kopieer(url)} className="inline-flex min-h-11 items-center gap-1.5">
        <DeelIcon className="size-4" />
        <span className="streep">Laat iemand anders betalen</span>
      </button>
      <span role="status" className={stand === "mislukt" ? "break-all" : "flex items-center gap-1.5 text-ok"}>
        {stand === "gelukt" && (
          <>
            <CheckIcon className="size-4" />
            Link gekopieerd
          </>
        )}
        {/* Mag de browser niet kopiëren, dan staat de link er om zelf te kopiëren. */}
        {stand === "mislukt" && url}
      </span>
    </p>
  );
}
