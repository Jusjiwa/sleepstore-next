// "Je bestelling": wit vak met alleen een lijn (besluit eigenaar), bij afrekenen en op het betaalscherm.
import type { ReactNode } from "react";
import { lineKey, type CartLine } from "@/lib/cart";
import { bedragDelen } from "@/lib/money";
import { inMunt, MUNTEN, type Bedragen, type Munt } from "@/lib/view/munt";
import { Heading } from "../Heading";
import { Muntprijs, MandFoto } from "../mand/Winkelmand";

export interface OverzichtRegel extends Pick<CartLine, "productId" | "variationId" | "qty" | "name" | "variant" | "image" | "priceCents"> {
  /** "Nog niet op voorraad. Ophalen in de winkel, verwacht in de week van 4 januari." */
  melding?: string;
}
export type Ontvangst = "ophalen" | "bezorgen";
export const ONTVANGST_NAAM: Record<Ontvangst, string> = { ophalen: "Ophalen in de winkel", bezorgen: "Bezorging op zaterdag" };

const Regel = ({ naam, children }: { naam: string; children: ReactNode }) => (
  <div className="flex items-baseline justify-between gap-4">
    <dt>{naam}</dt>
    <dd className="text-right">{children}</dd>
  </div>
);

export function Besteloverzicht({
  regels,
  ontvangst,
  ontvangstCents,
  kortingCents = 0,
  totaal,
  munt,
  onWijzig,
  children,
}: {
  regels: OverzichtRegel[];
  ontvangst: Ontvangst;
  /** 0 is "Gratis". null: nog niet bekend, dan staat er geen regel en mag er niet besteld worden. */
  ontvangstCents: number | null;
  /** Korting met punten. */
  kortingCents?: number;
  /** Het definitieve totaal in drie munten. */
  totaal: Bedragen;
  /** Alleen bij afrekenen: de gekozen munt staat groot bovenaan, de andere twee eronder. Zonder munt: "SRD 4.836 ($124)". */
  munt?: Munt;
  /** Alleen bij afrekenen: opent de winkelmand. */
  onWijzig?: () => void;
  /** Onder het totaal: de punten. */
  children?: ReactNode;
}) {
  const korting = bedragDelen(kortingCents);
  return (
    <section aria-label="Je bestelling" className="rounded-xl border border-line p-4 md:p-6 md:pt-5">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <Heading className="letter-stap min-w-0 flex-1">Je bestelling</Heading>
        {onWijzig && (
          <button type="button" onClick={onWijzig} className="letter-knop streep min-h-11">
            Wijzigen
          </button>
        )}
      </div>
      <ul>
        {regels.map((r) => {
          const { srd, usd } = bedragDelen(r.priceCents * r.qty);
          return (
            <li key={lineKey(r)} className="flex gap-4 border-b border-line py-4">
              <MandFoto src={r.image} className="size-20" />
              <div className="min-w-0 flex-1">
                <p className="letter-knop">{r.name}</p>
                <p className="letter-klein mt-1 text-muted">
                  {r.variant && <span className="block">{r.variant}</span>}
                  {r.qty} {r.qty === 1 ? "stuk" : "stuks"}
                  {r.melding && <span className="mt-1 block">{r.melding}</span>}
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
            <Muntprijs cents={regels.reduce((n, r) => n + r.priceCents * r.qty, 0)} className="text-tekst" />
          </Regel>
        )}
        {ontvangstCents !== null && <Regel naam={ONTVANGST_NAAM[ontvangst]}>{ontvangstCents === 0 ? "Gratis" : <Muntprijs cents={ontvangstCents} className="text-tekst" />}</Regel>}
        {kortingCents > 0 && (
          <Regel naam="Korting met punten">
            {korting.srd} <span className="letter-klein text-muted">{korting.usd}</span> eraf
          </Regel>
        )}
        <div className="flex items-baseline justify-between gap-4">
          <dt className="letter-knop">Totaal</dt>
          <dd className="text-right">
            {munt ? (
              <>
                <span className="block text-titel md:text-2xl md:leading-8">{inMunt(munt, totaal)}</span>
                {MUNTEN.filter((m) => m !== munt).map((m) => (
                  <span key={m} className="mt-1 block text-muted">
                    {inMunt(m, totaal)}
                  </span>
                ))}
              </>
            ) : (
              <Muntprijs cents={totaal.usdCents} className="text-titel md:text-2xl md:leading-8" klein="text-tekst" />
            )}
          </dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
