"use client";
import { useState } from "react";
import { PUNTEN } from "@/lib/checkout-regels";
import { dollars } from "@/lib/money";
import { LINKS } from "@/lib/view/links";
import { wasIngelogd } from "../account/sessie";
import { ChevronRightIcon } from "../Icons";
import { KnopLink } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { Spaarvarken, VarkenRondje } from "../ui/Spaarvarken";

/** "Verdien 89 spaarpunten met dit artikel"; een tik opent de uitleg met het varken. */
export function Puntenbalk({ punten, ingelogd }: { punten: number; /** Weggelaten: wat deze browser onthield. Alleen te zien in het paneel, dus pas na een tik. */ ingelogd?: boolean }) {
  const [open, setOpen] = useState(false);
  if (punten < 1) return null;
  const lid = ingelogd ?? (open && wasIngelogd());
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-sand indruk px-3 py-1 text-left focus-visible:rounded-xl muis:bg-sand-deep">
        <VarkenRondje className="size-6 md:size-7" />
        <span className="letter-klein flex-1 md:text-knop">
          Verdien <b className="font-bold">{punten} {punten === 1 ? "spaarpunt" : "spaarpunten"}</b> met dit artikel
        </span>
        <ChevronRightIcon className="size-4" strokeWidth={2.25} />
      </button>
      <Paneel open={open} onSluit={() => setOpen(false)} label="Spaarpunten" plek="zij" kop={<p className="letter-paneel">Spaarpunten</p>}>
        <div className="letter-knop mt-4 grid gap-4 rounded-xl bg-sand px-4 py-6 text-center">
          <Spaarvarken />
          <p>
            $1 = 1 spaarpunt
            <br />
            {PUNTEN.kosten} spaarpunten = {dollars(PUNTEN.waardeCents)} korting
          </p>
        </div>
        <div className="letter-tekst mt-6 grid gap-4 text-muted">
          <p>{lid ? "Je spaart punten bij elke bestelling." : "Je spaart punten bij elke bestelling met een account. Log in of maak een account aan."}</p>
          <p>Heb je {PUNTEN.kosten} punten, dan krijg je {dollars(PUNTEN.waardeCents)} korting op een volgende bestelling.</p>
        </div>
        <KnopLink href={LINKS.account} prefetch={false} soort="tweede" vol className="mt-6">
          {lid ? "Bekijk je punten" : "Inloggen of account maken"}
        </KnopLink>
      </Paneel>
    </>
  );
}
