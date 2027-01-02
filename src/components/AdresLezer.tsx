"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useEffectEvent } from "react";

function Lezer({ onAdres }: { onAdres: () => void }) {
  const pad = usePathname();
  const vraag = useSearchParams().toString();
  const lees = useEffectEvent(onAdres);
  useEffect(() => lees(), [pad, vraag]);
  return null;
}

/**
 * Meldt na het laden en bij elke verandering van het adres (terugknop, link naar dezelfde pagina) dat window.location te lezen is.
 * Alleen dit stukje wacht op het adres: de rest van de pagina staat vooraf klaar en wordt nooit vervangen.
 */
export const AdresLezer = (props: { onAdres: () => void }) => (
  <Suspense fallback={null}>
    <Lezer {...props} />
  </Suspense>
);
