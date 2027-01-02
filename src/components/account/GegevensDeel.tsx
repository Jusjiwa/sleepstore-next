"use client";
// De pagina Gegevens na het laden: koppelt het formulier aan de server.
import { useRouter } from "next/navigation";
import { bewaarNaam } from "@/app/(prive)/account/acties";
import { GegevensKaart, type Klant } from "./Gegevens";
import type { StuurStap } from "./Inloggen";
import { laadOpnieuw, stuurStap } from "./sessie";

/** Sessie verlopen: de pagina laadt opnieuw en toont het inlogscherm, daarna is de klant weer hier. */
const bewaak = <T extends { ok: true } | { ok: false; code: string }>(r: T): T => {
  if (!r.ok && r.code === "ssc_session") laadOpnieuw();
  return r;
};
const stap: StuurStap = async (s) => bewaak(await stuurStap(s));

export function GegevensDeel({ klant }: { klant: Klant }) {
  const router = useRouter();
  return (
    <GegevensKaart
      klant={klant}
      onStap={stap}
      onGewijzigd={() => router.refresh()}
      onOpslaan={async (naam) => {
        const r = bewaak(await bewaarNaam(naam));
        return r.ok ? null : r.message;
      }}
    />
  );
}
