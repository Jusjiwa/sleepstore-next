// Alleen voor knoppen die iets via WhatsApp doen: groen vlak, wit teken, witte vette tekst.
import { whatsappHelpUrl } from "@/config/site";
import type { ComponentProps } from "react";
import { SpinnerIcon, WhatsAppTijdelijkIcon } from "../Icons";

export function WhatsAppKnop({
  tekst = "WhatsApp ons",
  href = whatsappHelpUrl(),
  maat = "gewoon",
  vol = false,
  bezig = false,
  knop,
  className = "",
}: {
  tekst?: string;
  /** Een wa.me adres, bijvoorbeeld uit whatsappHelpUrl("de Jersey hoeslaken"). */
  href?: string;
  /** klein is 44 (panelen), gewoon 44 en op desktop 48, groot 56 (op de plek van de bestelknop). */
  maat?: "klein" | "gewoon" | "groot";
  vol?: boolean;
  /** Draaiend rondje in plaats van het teken; de knop is dan even niet te gebruiken. */
  bezig?: boolean;
  /** Geen link maar een echte knop: voor iets dat wij via WhatsApp versturen ("Geef me een seintje", "Stuur code"). */
  knop?: Omit<ComponentProps<"button">, "className" | "children">;
  className?: string;
}) {
  const hoogte = { klein: "md:min-h-11", gewoon: "", groot: "min-h-14 md:min-h-14" }[maat];
  const stijl = `knop bg-whatsapp text-white ${hoogte} ${vol ? "w-full" : ""} ${className}`;
  const inhoud = (
    <>
      {bezig ? <SpinnerIcon className="size-5 animate-spin motion-reduce:animate-none" /> : <WhatsAppTijdelijkIcon className="size-5" />}
      {tekst}
    </>
  );
  if (knop) {
    return (
      <button type="button" {...knop} disabled={knop.disabled || bezig} aria-busy={bezig || undefined} className={stijl}>
        {inhoud}
      </button>
    );
  }
  return (
    // Zonder href is een link niet te openen: precies wat we willen zolang hij bezig is.
    <a href={bezig ? undefined : href} aria-disabled={bezig || undefined} aria-busy={bezig || undefined} className={stijl}>
      {inhoud}
    </a>
  );
}
