"use client";
import Link from "next/link";
import type { CartLine } from "@/lib/cart";
import { cart } from "@/lib/cart-store";
import { voorladen } from "@/lib/view/links";
import { MandjeIcon } from "../Icons";

// Zichtbaar 36 op de telefoon en 44 op desktop; aanraken kan altijd op 44 (het onzichtbare vlak van after).
const ROND = "mandje relative z-10 grid size-9 shrink-0 place-items-center rounded-full after:absolute after:-inset-1 focus-visible:rounded-full vol:size-11";

/**
 * Het gele mandje op een kaart. Met een mandregel gaat het product er direct in; zonder gaat de knop naar het product,
 * want dan valt er eerst nog iets te kiezen. Uitverkocht: grijs en niet te gebruiken.
 */
export function MandKnop({ naam, href, mandregel, uitverkocht = false }: { naam: string; href: string; mandregel: CartLine | null; uitverkocht?: boolean }) {
  const teken = <MandjeIcon className="size-5 vol:size-6" strokeWidth={2.25} />;
  if (uitverkocht) {
    return (
      <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-sand-deep text-field vol:size-11">
        {teken}
      </span>
    );
  }
  const geel = `${ROND} bg-action transition-[background-color,scale] duration-(--duration-press) ease-out active:scale-95 muis:bg-action-hover`;
  return mandregel ? (
    <button type="button" onClick={() => cart.add([mandregel])} aria-label={`${naam} in winkelmand`} className={geel}>
      {teken}
    </button>
  ) : (
    <Link href={href} prefetch={voorladen(href)} aria-label={`${naam} kiezen`} className={geel}>
      {teken}
    </Link>
  );
}
