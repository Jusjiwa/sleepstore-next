"use client";
// Maathulp: vul de breedte van je matras in en de goede maat is gekozen, of tik er zelf een aan. De regels staan in
// lib/size-match.ts. Het venster is niet getekend; alleen de link. Inhoud van december, vorm van "Kies je maat".
import { useId, useState } from "react";
import { whatsappHelpUrl } from "@/config/site";
import { sizeForWidth, type SizeRow } from "@/lib/size-match";
import { CheckIcon, RulerIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";

export function Maathulp({ maten, gekozen, onKies, uitverkocht, onderwerp }: { maten: SizeRow[]; gekozen?: string; onKies: (maat: string) => void; uitverkocht: (maat: string) => boolean; /** Voor de WhatsApp vraag, met lidwoord: "de Jersey hoeslaken". */ onderwerp: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [breedte, setBreedte] = useState("");
  const cm = Number(breedte);
  const past = breedte ? sizeForWidth(cm, maten) : null;

  const typ = (ruw: string) => {
    const cijfers = ruw.replace(/\D/g, "").slice(0, 3);
    setBreedte(cijfers);
    const maat = cijfers ? sizeForWidth(Number(cijfers), maten) : null;
    if (maat && !uitverkocht(maat.value)) onKies(maat.value);
  };
  // Onder de 50 is iemand nog aan het typen (1, 16, 160): dan nog geen melding.
  const melding = past ? (uitverkocht(past.value) ? `Bij ${cm} cm past ${past.title}, maar die is uitverkocht.` : `Bij ${cm} cm past ${past.title}. Die is gekozen.`) : cm >= 50 ? `Geen passende maat voor ${cm} cm.` : "";

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="letter-klein relative flex h-6 items-center gap-1 font-normal after:absolute after:-inset-x-2 after:-inset-y-2.5">
        <RulerIcon className="size-4" />
        <span className="streep">Maathulp</span>
      </button>
      <Paneel open={open} onSluit={() => setOpen(false)} label="Maathulp" plek="zij" kop={<p className="letter-paneel">Maathulp</p>}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
          }}
          className="mt-4 grid gap-2"
        >
          <label htmlFor={id} className="letter-knop">
            Breedte van je matras in cm
          </label>
          <div className="flex gap-2">
            <input id={id} inputMode="numeric" autoComplete="off" value={breedte} onChange={(e) => typ(e.target.value)} className="veld min-w-0 flex-1" />
            <Knop type="submit" soort="tweede" className="min-h-12">
              Klaar
            </Knop>
          </div>
          {/* Vaste hoogte: het antwoord komt erbij zonder dat de lijst eronder verspringt. */}
          <p aria-live="polite" className="letter-klein min-h-5 text-muted">
            {melding}
          </p>
        </form>
        <ul className="mt-2 border-t border-line">
          {maten.map((m) => {
            const weg = uitverkocht(m.value);
            return (
              <li key={m.value} className="border-b border-line">
                <button
                  type="button"
                  disabled={weg}
                  aria-pressed={m.value === gekozen}
                  onClick={() => {
                    onKies(m.value);
                    setOpen(false);
                  }}
                  className="flex min-h-16 w-full items-center justify-between gap-4 py-2 text-left disabled:cursor-not-allowed disabled:text-muted enabled:muis:bg-sand"
                >
                  <span>
                    <span className="letter-knop block">{m.title}</span>
                    {m.lines.map((regel) => (
                      <span key={regel} className="letter-klein block text-muted">
                        {regel}
                      </span>
                    ))}
                  </span>
                  {weg ? <span className="letter-klein text-muted">Uitverkocht</span> : m.value === gekozen && <CheckIcon className="size-5 text-selected" strokeWidth={2.25} />}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="letter-tekst mt-6 text-muted">
          Twijfel je?{" "}
          <a href={whatsappHelpUrl(onderwerp)} className="streep relative text-ink after:absolute after:-inset-y-2.5 after:inset-x-0">
            WhatsApp ons
          </a>
        </p>
      </Paneel>
    </>
  );
}
