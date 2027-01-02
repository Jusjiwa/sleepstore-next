"use client";
// Uitverkocht: op de plek van voorraadregel en bestelknop. Een veld, een bericht.
import { useId, useState } from "react";
import { normalizePhone, phoneProblem } from "@/lib/phone";
import { VoorraadRegel } from "../blokken/Winkelkaart";
import { FoutIcon, GeluktIcon } from "../Icons";
import { TelefoonVeld } from "../ui/TelefoonVeld";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";

/** "+597 8123456" in landcode en nummer; zonder landcode is het een Surinaams nummer. */
const splits = (nummer: string) => {
  const [, code, rest] = /^(\+\d+) (.*)$/.exec(nummer) ?? [];
  return code ? { code, rest } : { code: undefined, rest: nummer };
};
const heel = (nummer: string) => (nummer && !nummer.startsWith("+") ? `+597 ${nummer}` : nummer);

export type SeintjeUitslag = "gelukt" | "nummer" | "verbinding";

export function Seintje({
  wat,
  onVerstuur,
  beginNummer = "",
  begin,
}: {
  /** "dit kussen", "deze kleur", "deze maat" of "dit product". */
  wat: string;
  onVerstuur: (nummer: string) => Promise<SeintjeUitslag>;
  /** Van wie ingelogd is. Mag later binnenkomen: het vult alleen een leeg veld. */
  beginNummer?: string;
  /** Alleen voor de controlepagina: meteen in deze toestand. */
  begin?: SeintjeUitslag;
}) {
  const id = useId();
  const [nummer, setNummer] = useState(heel(beginNummer));
  const [bekend, setBekend] = useState(beginNummer);
  const [versie, setVersie] = useState(0);
  if (beginNummer !== bekend) {
    setBekend(beginNummer);
    if (!nummer) {
      setNummer(heel(beginNummer));
      setVersie(versie + 1);
    }
  }
  const [uitslag, setUitslag] = useState<SeintjeUitslag | undefined>(begin);
  const [bezig, setBezig] = useState(false);

  const verstuur = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bezig) return;
    // Een vast nummer heeft geen WhatsApp: dan nooit een bericht beloven.
    if (phoneProblem(nummer) || normalizePhone(nummer)?.whatsapp === false) return setUitslag("nummer");
    setBezig(true);
    setUitslag(undefined);
    setUitslag(await onVerstuur(nummer).catch(() => "verbinding" as const));
    setBezig(false);
  };

  const begint = splits(bekend);
  return (
    // Met data-hj-suppress: een opname van Hotjar mag het nummer nooit laten zien.
    <div data-hj-suppress="" className="grid gap-3">
      <VoorraadRegel voorraad="uitverkocht" />
      {uitslag === "gelukt" ? (
        <p role="status" className="verschijn letter-knop flex gap-2">
          <GeluktIcon className="mt-0.5 size-5 text-bottle" />
          Gelukt. Je krijgt een WhatsApp bericht zodra dit product weer op voorraad is.
        </p>
      ) : (
        <form onSubmit={verstuur} noValidate className="grid gap-3">
          <p className="text-knop font-medium text-muted">Laat je WhatsApp nummer achter. Je krijgt één bericht zodra {wat} weer op voorraad is.</p>
          <TelefoonVeld
            key={versie}
            id={id}
            label="WhatsApp nummer"
            beginCode={begint.code}
            beginNummer={begint.rest}
            fout={uitslag === "nummer" ? "Vul een geldig WhatsApp nummer in." : undefined}
            onWaarde={(n) => {
              setNummer(n);
              setUitslag(undefined);
            }}
          />
          <WhatsAppKnop tekst="Geef me een seintje" maat="groot" vol bezig={bezig} knop={{ type: "submit" }} />
          {uitslag === "verbinding" && (
            <p role="alert" className="letter-klein flex gap-2 font-bold text-accent">
              <FoutIcon className="size-5" />
              We konden je aanmelding niet versturen. Controleer je internetverbinding en probeer het opnieuw.
            </p>
          )}
        </form>
      )}
    </div>
  );
}
