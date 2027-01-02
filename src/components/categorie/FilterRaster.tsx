"use client";
// Raster met filters, alleen voor Hoeslakens. Desktop: kolom links met maat voorop en een sorteerlijst. Telefoon: rij
// knoppen per soort, en "Filters" en sorteren als blad van onderen. De keuze staat in het adres.
// Staat zonder keuze in de vooraf gebouwde pagina; wat er in het adres staat komt er in de browser bij. Zo wordt het raster nooit
// vervangen en telt een tik op een mandje ook als de pagina net binnen is.
import { useRef, useState, type ReactNode } from "react";
import { leesAdres, maakAdres, pasToe, SORTERINGEN, type FilterGroep, type FilterKeuze, type FilterProduct, type Sortering } from "@/lib/view/filter";
import type { Kleur } from "@/lib/view/types";
import { AdresLezer } from "../AdresLezer";
import { Heading } from "../Heading";
import { CheckIcon, ChevronIcon, FilterIcon, SorteerIcon } from "../Icons";
import { Knop } from "../ui/Knop";
import { Paneel } from "../ui/Paneel";
import { useSleepRij } from "../ui/useSleepRij";
import { LegeLijst } from "./LegeLijst";
import { Raster } from "./Raster";

const LEEG: FilterKeuze = { maat: [], kleur: [], soort: [] };

function Vinkje({ naam, aan, onWissel, children }: { naam: string; aan: boolean; onWissel: () => void; children?: ReactNode }) {
  return (
    <label className="relative isolate flex min-h-11 cursor-pointer items-center gap-3 after:absolute after:inset-x-0 after:-inset-y-0.5 md:min-h-10">
      <span className="relative z-1 grid size-6 shrink-0 place-items-center">
        <input type="checkbox" checked={aan} onChange={onWissel} className="peer size-6 cursor-pointer appearance-none rounded-lg border border-field bg-paper checked:border-selected checked:bg-selected" />
        <CheckIcon className="pointer-events-none absolute hidden size-4 text-white peer-checked:block" strokeWidth={2.5} />
      </span>
      {children}
      <span className="text-tekst">{naam}</span>
    </label>
  );
}

export function FilterRaster({ producten, maten, kleuren, soorten = [], label }: { producten: FilterProduct[]; /** Op volgorde, klein naar groot. */ maten: string[]; kleuren: Kleur[]; soorten?: string[]; label: string }) {
  const soortrij = useRef<HTMLDivElement>(null);
  const sleepSoort = useSleepRij(soortrij);
  const [blad, setBlad] = useState<"filters" | "sorteren" | null>(null);
  const [adres, zetAdres] = useState("");
  const { keuze, sortering } = leesAdres(new URLSearchParams(adres), { maat: maten, kleur: kleuren.map((k) => k.naam), soort: soorten });
  const lijst = pasToe(producten, keuze, sortering);
  // De soort is op desktop niet aan te vinken (Paper), maar een link kan hem wel meegeven: dan staan de knoppen er ook.
  const soortAan = keuze.soort.length > 0;
  const gekozen = keuze.maat.length + keuze.kleur.length;
  const aantal = `${lijst.length} ${lijst.length === 1 ? "product" : "producten"}`;

  // Geen router: de lijst staat al in de pagina, dus alleen het adres verandert. De terugknop gaat naar de vorige pagina.
  const zet = (k: FilterKeuze, s: Sortering = sortering) => {
    const nieuw = maakAdres(k, s, new URLSearchParams(window.location.search));
    zetAdres(nieuw);
    window.history.replaceState(null, "", window.location.pathname + nieuw);
  };
  const wissel = (groep: FilterGroep, naam: string) => zet({ ...keuze, [groep]: keuze[groep].includes(naam) ? keuze[groep].filter((n) => n !== naam) : [...keuze[groep], naam] });
  const wis = () => zet(LEEG);

  const groepen = (
    <>
      <fieldset className="border-t border-line pb-3 pt-4">
        <legend className="sr-only">Maat</legend>
        <p aria-hidden="true" className="letter-knop pb-1">Maat</p>
        {maten.map((m) => (
          <Vinkje key={m} naam={m} aan={keuze.maat.includes(m)} onWissel={() => wissel("maat", m)} />
        ))}
      </fieldset>
      <fieldset className="border-t border-line pb-3 pt-4">
        <legend className="sr-only">Kleur</legend>
        <p aria-hidden="true" className="letter-knop pb-1">Kleur</p>
        {kleuren.map((k) => (
          <Vinkje key={k.naam} naam={k.naam} aan={keuze.kleur.includes(k.naam)} onWissel={() => wissel("kleur", k.naam)}>
            <span aria-hidden="true" className="size-5 rounded-full inset-ring inset-ring-dot-edge" style={{ backgroundColor: k.hex }} />
          </Vinkje>
        ))}
      </fieldset>
    </>
  );

  return (
    <div className="kop:grid kop:grid-cols-[292px_minmax(0,1fr)] kop:items-start kop:gap-6">
      <AdresLezer onAdres={() => zetAdres(window.location.search)} />
      <aside aria-label="Filters" className="rounded-xl border border-line px-6 py-4 max-kop:hidden">
        <div className="flex min-h-11 items-center justify-between pb-1">
          <Heading className="letter-titel">Filter op</Heading>
          {(gekozen > 0 || soortAan) && (
            <button type="button" onClick={wis} className="streep min-h-11 px-1">
              Wis
            </button>
          )}
        </div>
        {groepen}
      </aside>

      <div>
        {soorten.length > 0 && (
          <div ref={soortrij} {...sleepSoort.handvatten} role="group" aria-label="Soort" className={`scrollbar-none relative -mx-(--marge) mb-4 flex gap-2 overflow-x-auto px-(--marge) py-0.5 ${soortAan ? "" : "kop:hidden"}`}>
            {soorten.map((s) => {
              const aan = keuze.soort.includes(s);
              return (
                <button key={s} type="button" aria-pressed={aan} onClick={() => wissel("soort", s)} className={`letter-knop min-h-11 shrink-0 rounded-full indruk px-4 focus-visible:rounded-full ${aan ? "bg-ink text-white" : "bg-sand muis:bg-sand-deep"}`}>
                  {s}
                </button>
              );
            })}
          </div>
        )}
        <div className="mb-4 flex min-h-12 items-center gap-3">
          <button type="button" aria-haspopup="dialog" onClick={() => setBlad("filters")} className="letter-klein relative inline-flex h-9 items-center gap-2 rounded-full indruk border border-ink px-4 font-bold after:absolute after:-inset-1.25 focus-visible:rounded-full kop:hidden">
            <FilterIcon className="size-4" />
            Filters{gekozen > 0 && ` (${gekozen})`}
          </button>
          <p role="status" className="letter-klein flex-1 text-muted kop:text-tekst">
            {aantal}
          </p>
          <button type="button" aria-haspopup="dialog" aria-label="Sorteren" onClick={() => setBlad("sorteren")} className="relative grid size-9 place-items-center rounded-full indruk border border-ink after:absolute after:-inset-1.25 focus-visible:rounded-full kop:hidden">
            <SorteerIcon className="size-4" />
          </button>
          <label className="knop relative px-6! inset-ring inset-ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 max-kop:hidden muis:bg-sand">
            <span className="text-tekst font-medium">Sorteer: {SORTERINGEN.find((s) => s.waarde === sortering)!.naam}</span>
            <ChevronIcon className="ml-2 size-4" />
            {/* De echte lijst ligt er onzichtbaar overheen, net als bij de landcode. */}
            <select aria-label="Sorteer" value={sortering} onChange={(e) => zet(keuze, e.target.value as Sortering)} className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0">
              {SORTERINGEN.map((s) => (
                <option key={s.waarde} value={s.waarde}>
                  {s.naam}
                </option>
              ))}
            </select>
          </label>
        </div>
        {lijst.length > 0 ? (
          <Raster producten={lijst.map((p) => p.product)} label={label} smal voorrang />
        ) : (
          <LegeLijst titel="Geen producten gevonden">
            <Knop soort="tweede" onClick={wis}>
              Wis
            </Knop>
          </LegeLijst>
        )}
      </div>

      <Paneel open={blad === "filters"} onSluit={() => setBlad(null)} label="Filter op" plek="zij" kop={<p className="letter-titel">Filter op</p>}>
        <div className="mt-3">{groepen}</div>
        <div className="sticky -bottom-8 -mx-4 flex gap-2 border-t border-line bg-paper px-4 py-4 md:-mx-8 md:px-8">
          <Knop soort="tweede" onClick={wis}>
            Wis
          </Knop>
          <Knop className="flex-1" onClick={() => setBlad(null)}>
            Toon {aantal}
          </Knop>
        </div>
      </Paneel>
      <Paneel open={blad === "sorteren"} onSluit={() => setBlad(null)} label="Sorteer op" plek="zij" kop={<p className="letter-titel">Sorteer op</p>}>
        <ul className="mt-3">
          {SORTERINGEN.map((s) => {
            const aan = s.waarde === sortering;
            return (
              <li key={s.waarde} className="border-t border-line">
                <button
                  type="button"
                  aria-pressed={aan}
                  onClick={() => {
                    zet(keuze, s.waarde);
                    setBlad(null);
                  }}
                  className={`flex min-h-14 w-full items-center justify-between text-left text-tekst active:bg-sand ${aan ? "font-bold" : ""}`}
                >
                  {s.naam}
                  {aan && <CheckIcon className="size-5" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Paneel>
    </div>
  );
}
