"use client";
import Link from "next/link";
import { useState } from "react";
import { hupje } from "@/lib/beweging";
import { cart } from "@/lib/cart-store";
import { voorladen } from "@/lib/view/links";
import type { CardProduct } from "@/lib/view/types";
import { haalVooraf, useVooraf } from "@/lib/vooraf";
import { laadMand } from "../cart/LazyCart";
import { MandjeIcon } from "../Icons";
import { Later } from "../ui/Later";

// Het paneel laadt pas als iemand de knop nadert, of op de telefoon in een rustig moment.
const laadPaneel = () => import("../mand/KiesJeMaat").then((m) => m.KiesJeMaat);
const naarMaten = hupje(() => haalVooraf(laadPaneel));
const naarMand = hupje(() => haalVooraf(laadMand)); // "Toegevoegd" zit in het mandvenster
const naarProduct = hupje();

// Zichtbaar 36 op de telefoon en 44 op desktop; aanraken kan altijd op 44 (het onzichtbare vlak van after).
const ROND = "mandje relative z-10 grid size-9 shrink-0 place-items-center rounded-full after:absolute after:-inset-1 focus-visible:rounded-full vol:size-11";

/**
 * Het gele mandje op een kaart. Met een mandregel gaat het product er direct in. Met maten opent "Kies je maat". Anders
 * gaat de knop naar het product, want dan valt er eerst nog meer te kiezen. Uitverkocht: grijs en niet te gebruiken.
 */
export function MandKnop({ product }: { product: Pick<CardProduct, "naam" | "href" | "mandregel" | "maten" | "regel" | "beeld" | "voorraad"> }) {
  const { naam, href, mandregel, maten, regel, beeld } = product;
  const [open, setOpen] = useState(false);
  useVooraf(laadPaneel, { aan: !mandregel && !!maten?.length && product.voorraad !== "uitverkocht" });
  const teken = <MandjeIcon className="size-5 vol:size-6" strokeWidth={2.25} />;
  if (product.voorraad === "uitverkocht") {
    return (
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sand-deep text-field vol:size-11">
        {teken}
      </span>
    );
  }
  const geel = `${ROND} bg-action indruk muis:bg-action-hover`;
  if (mandregel) {
    return (
      <button type="button" {...naarMand} onClick={() => cart.add([mandregel])} aria-label={`${naam} in winkelmand`} className={geel}>
        {teken}
      </button>
    );
  }
  if (maten?.length) {
    return (
      <>
        <button type="button" {...naarMaten} aria-haspopup="dialog" onClick={() => setOpen(true)} aria-label={`${naam}: kies je maat`} className={geel}>
          {teken}
        </button>
        <Later
          laad={laadPaneel}
          open={open}
          sluit={() => setOpen(false)}
          geef={{
            open,
            onSluit: () => setOpen(false),
            naam,
            regel,
            beeld: beeld?.src,
            maten,
            onKies: (r) => {
              setOpen(false);
              cart.add([r]);
            },
          }}
        />
      </>
    );
  }
  return (
    <Link {...naarProduct} href={href} prefetch={voorladen(href)} aria-label={`${naam} kiezen`} className={geel}>
      {teken}
    </Link>
  );
}
