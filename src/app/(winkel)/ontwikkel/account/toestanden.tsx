"use client";
// Voorbeelden van Mijn account. De "server" hieronder speelt SleepStore Core na; er wordt niets verstuurd.
import { useState } from "react";
import { InlogPagina, InlogVenster, type StuurStap } from "@/components/account/Inloggen";
import { GegevensKaart, type Klant } from "@/components/account/Gegevens";
import { CodesKaart, PuntenKaart, type Winkelcode } from "@/components/account/Punten";
import { Knop } from "@/components/ui/Knop";

const even = (ms: number) => new Promise((klaar) => setTimeout(klaar, ms));
const mis = (code: string, message: string, status: number) => ({ ok: false as const, code, message, status });

/**
 * Codes in dit voorbeeld: 111111 is fout, 222222 te vaak fout, 333333 vraagt extra bewijs, 444444 is een nieuwe klant,
 * al het andere is goed. Bestelnummer 12345 is goed, 999 vraagt daarna nog een mailcode.
 */
const proef: StuurStap = async (s) => {
  await even(400);
  const code = { ok: true as const, step: "code" as const, expiresIn: 600, resendIn: 3 };
  if (s.step === "start") return s.target.includes("000000") ? mis("ssc_limit", "Te veel.", 429) : code;
  if (s.step === "phone_start") return { ...code, needsOld: true };
  if (s.step === "email_start") return code;
  if (s.step === "phone_confirm") return s.newCode === "111111" ? { ...mis("ssc_code", "", 401), field: "new" } : s.oldCode === "111111" ? { ...mis("ssc_code", "", 401), field: "old" } : { ok: true, step: "done" };
  if (s.step === "verify" || s.step === "email_confirm") {
    if (s.code === "111111") return mis("ssc_code", "", 401);
    if (s.code === "222222") return mis("ssc_limit", "", 429);
    if (s.code === "333333") return { ok: true, step: "proof" };
    if (s.code === "444444") return { ok: true, step: "name" };
  }
  if (s.step === "order") return s.order === "12345" ? { ok: true, step: "done" } : s.order === "999" ? { ok: true, step: "proof" } : mis("ssc_order", "", 401);
  return { ok: true, step: "done" };
};

export function InlogVensterVoorbeeld() {
  const [open, setOpen] = useState(false);
  const [keer, setKeer] = useState(0);
  const [klaar, setKlaar] = useState(false);
  return (
    <div>
      <Knop
        soort="tweede"
        onClick={() => {
          setKeer(keer + 1);
          setOpen(true);
        }}
      >
        Open inloggen
      </Knop>
      <p role="status" className="letter-klein mt-2 text-muted">
        {klaar && "Voorbeeld: ingelogd"}
      </p>
      <InlogVenster
        key={keer}
        open={open}
        onSluit={() => setOpen(false)}
        onStap={proef}
        onKlaar={() => {
          setOpen(false);
          setKlaar(true);
        }}
      />
    </div>
  );
}

export function InlogPaginaVoorbeeld({ wa }: { wa?: boolean }) {
  const [klaar, setKlaar] = useState(false);
  return klaar ? <p role="status">Voorbeeld: ingelogd</p> : <InlogPagina wa={wa} onStap={proef} onKlaar={() => setKlaar(true)} />;
}

export function PuntenVoorbeeld({ codes: begin }: { codes: Winkelcode[] }) {
  const [punten, setPunten] = useState(147);
  const [codes, setCodes] = useState<Winkelcode[]>(begin);
  return (
    <>
      <PuntenKaart
        punten={punten}
        onderweg={89}
        gebruikt={punten < 100}
        onInwissel={async () => {
          await even(500);
          setPunten(punten - 100);
          setCodes([{ code: "SS-7K3M-Q9PD", korting: "SRD 195 ($5)", geldigTot: "29 december 2027", staat: "open" }, ...codes]);
          return null;
        }}
      />
      <CodesKaart codes={codes} />
    </>
  );
}

export function GegevensVoorbeeld({ klant }: { klant: Klant }) {
  return (
    <GegevensKaart
      klant={klant}
      onStap={proef}
      onGewijzigd={() => {}}
      onOpslaan={async () => {
        await even(400);
        return null;
      }}
    />
  );
}
