// "Je bestelling": wit vak met alleen een lijn (besluit eigenaar), bij afrekenen en op het betaalscherm.
import type { ReactNode } from "react";
import { lineKey, type CartLine } from "@/lib/cart";
import { bedragDelen } from "@/lib/money";
import { inMunt, muntenVan, type Bedragen, type Munt, type Reken } from "@/lib/view/munt";
import { Heading } from "../Heading";
import { Muntprijs, MandFoto } from "../mand/Winkelmand";

export interface OverzichtRegel extends Pick<CartLine, "productId" | "variationId" | "qty" | "name" | "variant" | "image" | "priceCents"> {
  /** Een pre-order: "Nog niet op voorraad. Ophalen in de winkel." */
  melding?: string;
  /** Waarom deze regel het bestellen tegenhoudt: "Niet (genoeg) op voorraad". */
  fout?: string;
  /** Van de server, na het bestellen: wat deze regel kostte, na korting. Anders prijs keer aantal. */
  totaalCents?: number;
}
export type Ontvangst = "ophalen" | "bezorgen";
export const ONTVANGST_NAAM: Record<Ontvangst, string> = { ophalen: "Ophalen in de winkel", bezorgen: "Bezorging op zaterdag" };

const regelTotaal = (r: OverzichtRegel) => r.totaalCents ?? r.priceCents * r.qty;

/** "160/180 × 200 cm" blijft op één regel; afbreken kan na de komma. */
const bijeen = (variant: string) => variant.replace(/ × /g, "\u00a0×\u00a0").replace(/ cm/g, "\u00a0cm");

/** "2 kussens" noemt het aantal al: "1 stuk" eronder leest dubbel (Paper, Korting bij kussens). */
const noemtAantal = (r: OverzichtRegel) => r.qty === 1 && /(?:^|, )\d+ [a-z]+$/i.test(`${r.name}, ${r.variant}`.replace(/, $/, ""));

const Regel = ({ naam, children }: { naam: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4">
    <dt>{naam}</dt>
    <dd className="text-right in-data-laden:invisible">{children}</dd>
  </div>
);

export function Besteloverzicht({
  regels,
  ontvangst,
  ontvangstCents,
  productenCents,
  kortingCents = 0,
  kortingVerwerkt = false,
  totaal,
  munt,
  reken = bedragDelen,
  laden = false,
  onWijzig,
  children,
}: {
  regels: OverzichtRegel[];
  ontvangst: Ontvangst;
  /** 0 is "Gratis". null: nog niet bekend, dan staat er geen regel en mag er niet besteld worden. */
  ontvangstCents: number | null;
  /** Alle producten samen, als de winkel een ander bedrag noemt dan de regels. */
  productenCents?: number;
  /** Korting met punten. */
  kortingCents?: number;
  /** De winkel heeft de korting al van de regels afgehaald: dan niet nog eens "eraf". */
  kortingVerwerkt?: boolean;
  /** Het definitieve totaal in drie munten. */
  totaal: Bedragen;
  /** Alleen bij afrekenen: de gekozen munt staat groot bovenaan, de andere twee eronder. Zonder munt: "SRD 4.836 ($124)". */
  munt?: Munt;
  reken?: Reken;
  /** De mand is nog niet gelezen: één leeg vak, zo hoog als de regels straks zijn (--mand, zie app/(winkel)/afrekenen/page.tsx). */
  laden?: boolean;
  /** Alleen bij afrekenen: opent de winkelmand. */
  onWijzig?: () => void;
  /** Onder het totaal: de punten. */
  children?: ReactNode;
}) {
  const korting = reken(kortingCents);
  return (
    <section aria-label="Je bestelling" data-hj-suppress="" className="rounded-xl border border-line p-4 md:p-6 md:pt-5">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Heading className="letter-stap min-w-0 flex-1">Je bestelling</Heading>
        {onWijzig && (
          <button type="button" onClick={onWijzig} className="letter-knop streep min-h-11">
            Wijzigen
          </button>
        )}
      </div>
      <ul>
        {laden && (
          <li style={{ height: "var(--mand, 7.0625rem)" }} className="border-b border-line py-4">
            <MandFoto src={null} className="size-20" />
          </li>
        )}
        {regels.map((r) => {
          const { srd, usd } = reken(regelTotaal(r));
          return (
            <li key={lineKey(r)} className="flex gap-4 border-b border-line py-4">
              <MandFoto src={r.image} className="size-20" />
              <div className="min-w-0 flex-1">
                <p className="letter-knop">{r.name}</p>
                <p className="letter-klein mt-1 text-muted">
                  {(r.variant || r.melding) && <span className="block">{bijeen([r.variant, r.melding && "pre-order"].filter(Boolean).join(", "))}</span>}
                  {!noemtAantal(r) && `${r.qty} ${r.qty === 1 ? "stuk" : "stuks"}`}
                  {r.melding && <span className="mt-1 block">{r.melding}</span>}
                  {r.fout && <span className="mt-1 block font-bold text-accent">{r.fout}</span>}
                </p>
              </div>
              <p className="shrink-0 text-right text-tekst font-medium">
                {srd}
                <span className="letter-klein block text-muted">{usd}</span>
              </p>
            </li>
          );
        })}
      </ul>
      <dl aria-live="polite" className="grid gap-2 pt-4 text-tekst font-medium">
        {onWijzig && (
          <Regel naam="Producten">
            <Muntprijs cents={productenCents ?? regels.reduce((n, r) => n + regelTotaal(r), 0)} className="text-tekst" reken={reken} />
          </Regel>
        )}
        {ontvangstCents !== null && <Regel naam={ONTVANGST_NAAM[ontvangst]}>{ontvangstCents === 0 ? "Gratis" : <Muntprijs cents={ontvangstCents} className="text-tekst" reken={reken} />}</Regel>}
        {kortingCents > 0 && (
          <Regel naam="Korting met punten">
            {korting.srd} <span className="letter-klein text-muted">{korting.usd}</span> {kortingVerwerkt ? "al verrekend" : "eraf"}
          </Regel>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="letter-knop">Totaal</dt>
          <dd className="text-right in-data-laden:invisible">
            {munt ? (
              <>
                <span className="block text-titel md:text-2xl md:leading-8">{inMunt(munt, totaal)}</span>
                {muntenVan(totaal).filter((m) => m !== munt).map((m) => (
                  <span key={m} className="mt-1 block text-muted">
                    {inMunt(m, totaal)}
                  </span>
                ))}
              </>
            ) : (
              <Muntprijs cents={totaal.usdCents} className="text-titel md:text-2xl md:leading-8" klein="text-tekst" reken={reken} />
            )}
          </dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
