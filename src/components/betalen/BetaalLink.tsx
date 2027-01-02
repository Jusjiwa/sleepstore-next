"use client";
import { useRef } from "react";
import { CheckIcon, DeelIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { SluitKnop } from "../ui/SluitKnop";
import { useKopieer } from "./Bankgegevens";

/**
 * Kopieert de link waarmee iemand anders kan betalen. Mag de browser niet kopiëren, dan staat de link er om zelf over te nemen,
 * tot de klant hem sluit. Niet tonen zodra er een bewijs binnen is.
 */
export function BetaalLink({ pad }: { /** Adres van de betaalpagina voor iemand anders, zonder domein: "/betalen/4711?code=…". */ pad: string }) {
  const { stand, kopieer, rust } = useKopieer();
  const knop = useRef<HTMLButtonElement>(null);
  const kopieerLink = () => kopieer(new URL(pad, location.origin).href);
  return (
    <div>
      <div className="letter-klein flex min-h-11 flex-wrap items-center gap-x-4">
        <button ref={knop} type="button" onClick={kopieerLink} className="inline-flex min-h-11 items-center gap-1.5">
          <DeelIcon className="size-4" />
          <span className="streep">Laat iemand anders betalen</span>
        </button>
        <span role="status" className="text-ok">
          {stand === "gelukt" && (
            <span className="verschijn flex items-center gap-1.5">
              <CheckIcon className="size-4" />
              Link gekopieerd
            </span>
          )}
        </span>
      </div>
      {stand === "mislukt" && (
        <div className="verschijn mt-1 flex items-start gap-2 rounded-xl border border-line p-4">
          <div className="min-w-0 flex-1">
            <p role="alert" className="select-all break-all text-knop font-medium">{new URL(pad, location.origin).href}</p>
            <Knop soort="tweede" onClick={kopieerLink} className="mt-3">
              Kopieer
            </Knop>
          </div>
          <SluitKnop
            className="-mr-2 -mt-3"
            onClick={() => {
              rust();
              knop.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
