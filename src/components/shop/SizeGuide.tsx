"use client";
// Maathulp bij een maatkeuze (overgenomen van de december site). Bovenaan vult de bezoeker de breedte van de matras
// in: de maat die daarvoor bedoeld is wordt dan meteen gekozen. Daaronder staan alle maten; een tik kiest er zelf een.
// Dezelfde native <dialog> als de winkelmand; op mobiel een blad onderaan.
import { useId, useRef, useState } from "react";
import { whatsappHelpUrl } from "@/config/site";
import { sizeForWidth, type SizeRow } from "@/lib/size-match";
import { inputClass } from "../Field";
import { CheckIcon, CloseIcon, RulerIcon } from "../Icons";
import { Heading } from "../Heading";

export function SizeGuide({ rows, value, onPick, soldOut, topic }: { rows: SizeRow[]; value: string; onPick: (size: string) => void; soldOut: (size: string) => boolean; /** Onderwerp voor de WhatsApp vraag, met lidwoord. */ topic: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const inputId = useId();
  const [width, setWidth] = useState("");
  const close = () => dialog.current?.close();

  const matchFor = (digits: string) => (digits ? sizeForWidth(Number(digits), rows) : null);
  const cm = Number(width);
  const match = matchFor(width);
  // Onder de 50 is iemand nog aan het typen (1, 16, 160): dan nog geen melding.
  const noFit = cm >= 50 && !match;

  const typeWidth = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 3);
    setWidth(digits);
    const size = matchFor(digits);
    if (size && !soldOut(size.value)) onPick(size.value);
  };

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog" className="group flex min-h-11 items-center">
        <span className="flex h-8 items-center gap-1.5 rounded-md border border-edge px-2.5 transition-colors duration-150 group-hover:border-field">
          <RulerIcon className="h-4 w-4" />
          Maathulp
        </span>
      </button>
      <dialog ref={dialog} className="popup popup-narrow popup-sheet" aria-labelledby={titleId} onClick={(e) => e.target === dialog.current && close()}>
        <header className="flex shrink-0 items-center justify-between border-b border-line py-3 pl-5 pr-3 sm:pl-6">
          <Heading as="h2" id={titleId} className="min-w-0 flex-1 text-xl sm:text-2xl">
            Welke maat past bij je bed?
          </Heading>
          <button type="button" onClick={close} aria-label="Sluiten" className="grid h-12 w-12 place-items-center rounded-full hover:bg-sand">
            <CloseIcon />
          </button>
        </header>
        <div className="scrollbar-soft min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-6">
          {/* method="dialog": Enter of Klaar sluit de popup, zonder eigen code. */}
          <form method="dialog">
            <label htmlFor={inputId} className="block font-bold">
              Hoe breed is je matras?
            </label>
            <div className="mt-2 flex gap-3">
              <div className="relative min-w-0 flex-1">
                <input id={inputId} value={width} onChange={(e) => typeWidth(e.target.value)} inputMode="numeric" autoComplete="off" placeholder="Bijvoorbeeld 160" className={`${inputClass} pr-12`} />
                <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">
                  cm
                </span>
              </div>
              <button className="btn-outline h-14 shrink-0 px-6 font-semibold">Klaar</button>
            </div>
            {/* Vaste regelhoogte: het antwoord verschijnt zonder dat de lijst eronder verspringt. */}
            <p aria-live="polite" className="mt-2 min-h-[1.625em]">
              {match && soldOut(match.value) ? (
                <>
                  Bij {cm} cm past <strong>{match.title}</strong>, maar die is uitverkocht.
                </>
              ) : match ? (
                <span className="flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-ok" />
                  <span>
                    Bij {cm} cm past <strong>{match.title}</strong>. Die is gekozen.
                  </span>
                </span>
              ) : noFit ? (
                `Geen passende maat voor ${cm} cm.`
              ) : (
                <span className="text-muted">Vul de breedte in centimeters in.</span>
              )}
            </p>
          </form>

          <ul className="mt-3 grid gap-3">
            {rows.map((row) => {
              const current = row.value === value;
              const out = soldOut(row.value);
              return (
                <li key={row.value}>
                  <button
                    type="button"
                    aria-pressed={current}
                    disabled={out}
                    onClick={() => {
                      onPick(row.value);
                      close();
                    }}
                    className={`block w-full rounded-xl border px-4 py-3 text-left transition-colors duration-150 ${current ? "border-selected bg-selected-tint" : "border-edge enabled:hover:border-field"}`}
                  >
                    <span className="flex items-center justify-between gap-4">
                      <span className={`font-display text-xl ${out ? "text-muted" : ""}`}>{row.title}</span>
                      {out ? (
                        <span className="shrink-0 text-muted">Uitverkocht</span>
                      ) : current ? (
                        <span className="flex shrink-0 items-center gap-1.5 font-semibold text-selected">
                          <CheckIcon className="h-4 w-4" />
                          Gekozen
                        </span>
                      ) : (
                        <span className="shrink-0 font-semibold underline underline-offset-4">Kies</span>
                      )}
                    </span>
                    <span className="mt-0.5 block text-muted">
                      {row.lines.map((line, i) => (
                        <span key={line} className={`block ${i === 0 && !out ? "text-ink" : ""}`}>
                          {line}
                        </span>
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4">
            Twijfel je?{" "}
            <a href={whatsappHelpUrl(topic)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline underline-offset-4">
              Vraag het via WhatsApp
            </a>
          </p>
        </div>
      </dialog>
    </>
  );
}
