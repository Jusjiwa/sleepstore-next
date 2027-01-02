"use client";
// Het betaalbewijs in al zijn toestanden. Dit onderdeel kiest en toont; versturen doet wie het gebruikt, en die geeft de
// nieuwe stand terug. Onder het vak staan "of" en de WhatsApp knop, tot er een bewijs binnen is.
import { useId, useRef } from "react";
import { AFGEKEURD, BEWIJS_FOUT, BEWIJS_SOORTEN, bewijsFout, teVerkleinen, type BewijsFout, type BewijsStand } from "@/lib/view/bewijs";
import { BestandIcon, BonIcon, FoutIcon, GeluktIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { WhatsAppKnop } from "../ui/WhatsAppKnop";

const link = "letter-klein streep min-h-11";

export function BetaalbewijsUpload({
  stand,
  onBestand,
  onFout,
  onVerwijder,
  onOpnieuw,
  nogEen = false,
  whatsapp,
}: {
  stand: BewijsStand;
  /** Krijgt een bestand dat qua soort en grootte mag; het gaat meteen weg, er is geen knop Versturen. */
  onBestand: (bestand: File) => void;
  /** Het gekozen bestand mag niet. */
  onFout: (fout: BewijsFout) => void;
  onVerwijder?: () => void;
  /** Hetzelfde bestand nog een keer versturen, na een fout in de verbinding. Zonder: opnieuw kiezen. */
  onOpnieuw?: () => void;
  /** Er is een bewijs dat niet te vervangen is (van iemand anders, of uit een eerder bezoek), maar een ander erbij kan nog. */
  nogEen?: boolean;
  /** Adres voor "Stuur betaalbewijs via WhatsApp"; null: geen knop. */
  whatsapp: string | null;
}) {
  const id = useId();
  const kiezer = useRef<HTMLInputElement>(null);
  const kies = () => kiezer.current?.click();
  const melding = stand.soort === "fout" ? (stand.tekst ?? BEWIJS_FOUT[stand.fout]) : stand.soort === "afgekeurd" ? AFGEKEURD[stand.reden] : null;
  const nogmaals = stand.soort === "fout" && stand.fout === "verbinding" && !!onOpnieuw;
  const Teken = stand.soort === "ontvangen" && stand.pdf ? BestandIcon : BonIcon;

  return (
    <div>
      <div className="rounded-xl bg-sand p-4 md:p-6">
        <input
          ref={kiezer}
          id={id}
          type="file"
          accept={BEWIJS_SOORTEN}
          aria-label="Betaalbewijs kiezen"
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            const bestand = e.target.files?.[0];
            // Leegmaken, zodat hetzelfde bestand nog een keer kiezen ook telt.
            e.target.value = "";
            if (!bestand) return;
            const fout = bewijsFout(bestand, teVerkleinen(bestand) ? Infinity : undefined);
            if (fout) onFout(fout);
            else onBestand(bestand);
          }}
        />
        {stand.soort === "bezig" ? (
          <div role="status" className="verschijn">
            <p className="letter-knop truncate">{stand.naam}</p>
            <div role="progressbar" aria-label="Bezig met uploaden" aria-valuenow={Math.round(stand.deel * 100)} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-1 overflow-hidden rounded-full bg-line">
              <div className="h-full origin-left rounded-full bg-ink transition-transform duration-(--duration-voortgang) ease-linear" style={{ transform: `scaleX(${stand.deel})` }} />
            </div>
            <p className="letter-klein mt-2 text-muted">Bezig met uploaden</p>
          </div>
        ) : stand.soort === "ontvangen" ? (
          <div className="verschijn">
            <div className="flex gap-4">
              {!stand.op && (
                <div className="grid h-32 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-sand-deep text-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- een bestand uit de browser zelf; next/image kan dat niet */}
                  {stand.voorbeeld && !stand.pdf ? <img src={stand.voorbeeld} alt="Je betaalbewijs" className="size-full object-cover" /> : <Teken className="size-6" />}
                </div>
              )}
              <div className="min-w-0">
                <p role="status" className="letter-knop flex gap-2">
                  <GeluktIcon className="mt-0.5 size-5 shrink-0 text-bottle" />
                  {stand.op ? `Ontvangen op ${stand.op}. We controleren je betaling.` : "Ontvangen. We controleren je betaling."}
                </p>
                {stand.naam && <p className="letter-klein mt-1 truncate text-muted">{stand.naam}</p>}
              </div>
            </div>
            {stand.melding && (
              <p role="alert" className="letter-knop mt-3 flex gap-2 text-accent">
                <FoutIcon className="mt-0.5 size-5 shrink-0" />
                {stand.melding}
              </p>
            )}
            {(!stand.vast || nogEen || (stand.pdf && stand.voorbeeld)) && (
              <div className="-mb-2 mt-2 flex flex-wrap gap-x-6">
                {stand.pdf && stand.voorbeeld && (
                  <a href={stand.voorbeeld} target="_blank" rel="noopener" className={`${link} inline-flex items-center`}>
                    Openen
                  </a>
                )}
                {!stand.vast && (
                  <button type="button" onClick={kies} className={link}>
                    Vervangen
                  </button>
                )}
                {!stand.vast && onVerwijder && (
                  <button type="button" onClick={onVerwijder} className={link}>
                    Verwijderen
                  </button>
                )}
                {stand.vast && nogEen && (
                  <button type="button" onClick={kies} className={link}>
                    Nog een betaalbewijs sturen
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
            {melding && (
              <p role="alert" className="letter-knop mb-4 flex gap-2 text-accent">
                <FoutIcon className="mt-0.5 size-5 shrink-0" />
                {melding}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              {nogmaals && (
                <Knop soort="tweede" onClick={onOpnieuw} className="bg-transparent">
                  Opnieuw proberen
                </Knop>
              )}
              {/* Ook na een fout in de verbinding: misschien was het toch het verkeerde bestand. */}
              {nogmaals ? (
                <button type="button" onClick={kies} className={link}>
                  Kies een ander bestand
                </button>
              ) : (
                <Knop soort="tweede" onClick={kies} className="bg-transparent">
                  Kies een bestand
                </Knop>
              )}
            </div>
            {stand.soort === "leeg" && <p className="letter-klein mt-2 text-muted">Foto, schermafbeelding of pdf</p>}
          </>
        )}
      </div>
      {whatsapp && stand.soort !== "ontvangen" && (
        <>
          <p className="letter-klein my-3 flex items-center gap-4 text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">of</p>
          <WhatsAppKnop tekst="Stuur betaalbewijs via WhatsApp" href={whatsapp} vol />
        </>
      )}
    </div>
  );
}
