"use client";
// Betaalscherm na een door de server bevestigde order. Toont per munt precies het bedrag dat de klant
// moet overboeken (eenmalig omgerekend vanaf het definitieve USD ordertotaal) met grote kopieerknoppen.
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { SITE, whatsappProofUrl } from "@/config/site";
import type { OrderSummary } from "@/lib/checkout-schema";
import { deadlineLabel, paymentDeadline, remainingLabel } from "@/lib/deadline";
import { centsToDecimalString, formatEur, formatSrd, formatUsd, formatUsdSrd } from "@/lib/money";
import { CheckIcon, ClockIcon, CopyIcon, WhatsAppIcon } from "./Icons";
import { Heading } from "@/components/Heading";

function CopyButton({ value, name }: { value: string; name: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <button type="button" onClick={copy} className="btn-outline flex h-12 shrink-0 items-center gap-2 px-4 font-bold">
      {state === "copied" ? <CheckIcon className="h-4 w-4" /> : <CopyIcon className="h-4 w-4" />}
      <span aria-live="polite">
        {state === "copied" ? (
          "Gekopieerd"
        ) : state === "failed" ? (
          "Lukt niet, typ over"
        ) : (
          <>
            Kopieer<span className="sr-only"> {name}</span>
          </>
        )}
      </span>
    </button>
  );
}

function Row({ term, value, copyValue, name }: { term: string; value: string; copyValue: string; name: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
      <p className="min-w-0">
        <span className="block text-muted">{term}</span>
        <span className="block break-words text-xl font-bold tabular-nums">{value}</span>
      </p>
      <CopyButton value={copyValue} name={name} />
    </div>
  );
}

const everySecond = (cb: () => void) => {
  const timer = setInterval(cb, 1000);
  return () => clearInterval(timer);
};
const currentSecond = () => Math.floor(Date.now() / 1000);

/** Betaaltermijn: tot wanneer de bestelling wordt vastgehouden en hoeveel tijd er nog is. */
function Deadline({ createdAt }: { createdAt?: string }) {
  // Server en hydratie kennen "nu" niet: dan staat alleen het vaste tijdstip er, de resterende tijd volgt direct.
  // De klok telt per seconde af, zodat je ziet dat de tijd loopt.
  const second = useSyncExternalStore(everySecond, currentSecond, () => null);
  const deadline = paymentDeadline(createdAt);
  if (deadline === null) return null;
  const left = second === null ? undefined : remainingLabel(deadline - second * 1000);
  const hours = SITE.paymentWindowHours;
  return (
    <div className="mt-6 flex items-start gap-3 rounded-2xl bg-selected-tint p-5">
      <ClockIcon className="mt-0.5 h-6 w-6 shrink-0 text-selected" />
      {left === null ? (
        <p>
          <span className="block text-lg font-bold">De termijn van {hours} uur is voorbij.</span>
          Stuur ons een WhatsApp bericht, dan kijken we of je bestelling nog beschikbaar is.
        </p>
      ) : (
        <p>
          <span className="block text-lg font-bold">We houden je bestelling {hours} uur voor je vast.</span>
          <span className="block">Betaal vóór {deadlineLabel(deadline)}.</span>
          {/* Vaste regelhoogte: de resterende tijd verschijnt na het laden zonder dat de pagina verspringt. */}
          <span className="block min-h-[1.5em] font-bold tabular-nums">{left && `Nog ${left}.`}</span>
        </p>
      )}
    </div>
  );
}

/** Wanneer en waar de klant zijn bestelling krijgt. */
function fulfilmentText(order: OrderSummary, paid: boolean): string {
  const pickup = order.fulfilment === "pickup";
  const shop = `${SITE.address.line1} (boven de DA), Paramaribo`;
  const start = paid ? "" : "Na ontvangst van je betaling ";
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return pickup ? cap(`${start}ligt je bestelling voor je klaar in ${shop}. ${SITE.hours}.`) : cap(`${start}bezorgen we je bestelling op zaterdag op het opgegeven adres in Paramaribo.`);
}

export function PaymentScreen({ order }: { order: OrderSummary }) {
  const demo = order.mode === "demo" || !order.orderNumber;
  const reference = order.orderNumber ?? "DEMO";
  const { accounts, beneficiary, name: bank } = SITE.bank;
  const [currency, setCurrency] = useState<"SRD" | "USD" | "EUR" | null>(null);

  if (order.paid) {
    return (
      <div className="shell max-w-[720px] py-16 text-center">
        <Heading as="h1" className="text-3xl sm:text-4xl">Je betaling is ontvangen. Bedankt!</Heading>
        <p className="mt-3 text-xl font-bold tabular-nums">Bestelnummer #{reference}</p>
        <p className="mx-auto mt-4 max-w-[58ch] text-lg text-muted">
          {fulfilmentText(order, true)}
        </p>
        <Link href="/" className="btn-cta mt-8 inline-flex h-14 items-center px-8">
          Naar de homepage
        </Link>
      </div>
    );
  }

  const options = [
    { currency: "SRD", amount: formatSrd(order.srd), raw: String(order.srd), account: accounts.SRD },
    { currency: "USD", amount: formatUsd(order.totalCents, true), raw: centsToDecimalString(order.totalCents), account: accounts.USD },
    { currency: "EUR", amount: formatEur(order.eur), raw: String(order.eur), account: accounts.EUR },
  ] as const;
  const chosen = options.find((o) => o.currency === currency);
  const description = demo ? "DEMO" : `Bestelling ${reference}`;

  return (
    <div className="shell max-w-[860px] py-8 lg:py-14">
      {demo && (
        <p role="status" className="mb-6 rounded-2xl border-2 border-ink bg-sand px-5 py-4 text-lg font-bold">
          Demo: geen echte bestelling geplaatst. Er is niets naar WooCommerce verstuurd en je hoeft niets te betalen.
        </p>
      )}
      <Heading as="h1" className="text-3xl sm:text-4xl">Je bestelling is ontvangen, maar nog niet betaald.</Heading>
      {!demo && <p className="mt-3 text-xl font-bold tabular-nums">Bestelnummer #{reference}</p>}
      <p className="mt-4 max-w-[62ch] text-lg text-muted">Maak het bedrag over per bank en stuur ons je betaalbewijs. Je bestelling wordt pas definitief bevestigd na ontvangst van je betaling.</p>
      <Deadline createdAt={order.createdAt} />

      <section aria-labelledby="stap-1" className="mt-10">
        <Heading as="h2" id="stap-1" className="text-2xl">
          1. Maak het bedrag over
        </Heading>
        {/* Eerst de munt kiezen, dan alleen dat ene blok (keuze van de eigenaar, 19 november 2026): drie blokken met
            acht kopieerknoppen onder elkaar was te veel. De vier regels staan in de volgorde van een overschrijving. */}
        <fieldset className="mt-4">
          <legend className="text-lg font-bold">In welke munt betaal je?</legend>
          <div className="mt-2 grid grid-cols-3 gap-2.5">
            {options.map((o) => (
              <label key={o.currency} className="tile min-h-16 flex-col items-center justify-center px-2 py-3 text-center">
                <input type="radio" name="munt" value={o.currency} checked={currency === o.currency} onChange={() => setCurrency(o.currency)} className="sr-only" />
                <span className="font-bold">{o.currency}</span>
                <span className="text-muted tabular-nums">{o.amount}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {chosen ? (
          <div className="mt-4 rounded-2xl border border-line px-5 py-2" aria-live="polite">
            <Heading as="h3" className="border-b border-line py-3 text-xl">
              Betalen in {chosen.currency} bij {bank}
            </Heading>
            <Row term={`${bank} ${chosen.currency} rekening`} value={chosen.account} copyValue={chosen.account} name={`het ${chosen.currency} rekeningnummer`} />
            <Row term="Naam begunstigde" value={beneficiary} copyValue={beneficiary} name="de naam van de begunstigde" />
            <Row term="Bedrag" value={chosen.amount} copyValue={chosen.raw} name={`het bedrag in ${chosen.currency}`} />
            <Row term="Omschrijving bij je betaling" value={demo ? "DEMO (geen echt bestelnummer)" : description} copyValue={description} name="de omschrijving" />
            {/* Zonder bestelnummer is een overschrijving niet aan een bestelling te koppelen: dit moet opvallen. */}
            <p className="border-t border-line py-3 font-bold">Vermeld altijd je bestelnummer als omschrijving. Zonder bestelnummer kunnen we je betaling niet aan je bestelling koppelen.</p>
          </div>
        ) : (
          <p className="mt-4 rounded-2xl bg-sand px-5 py-4 text-muted">Tik hierboven op je munt. Daarna zie je het rekeningnummer en het bedrag dat je overmaakt.</p>
        )}
      </section>

      <section aria-labelledby="stap-2" className="mt-10">
        <Heading as="h2" id="stap-2" className="text-2xl">
          2. Stuur je betaalbewijs
        </Heading>
        <p className="mt-2 max-w-[68ch] text-muted">Maak een foto of schermafbeelding van je overschrijving en voeg die in WhatsApp toe aan het bericht.</p>
        <a href={whatsappProofUrl(demo ? null : reference)} target="_blank" rel="noopener noreferrer" className="btn-cta mt-4 flex min-h-16 items-center justify-center gap-3 px-6 py-3 text-center">
          <WhatsAppIcon className="h-7 w-7" />
          Stuur betaalbewijs via WhatsApp
        </a>
        <p className="mt-2 text-center text-muted">WhatsApp {SITE.whatsapp.display}</p>
      </section>

      <section aria-labelledby="stap-3" className="mt-10">
        <Heading as="h2" id="stap-3" className="text-2xl">
          3. Wij bevestigen je bestelling
        </Heading>
        <p className="mt-2 max-w-[68ch] text-muted">
          {fulfilmentText(order, false)}{" "}
          Betaal je niet binnen {SITE.paymentWindowHours} uur, dan vervalt je bestelling en komen de artikelen weer vrij.
        </p>
      </section>

      <section aria-labelledby="overzicht" className="mt-10 rounded-2xl bg-sand p-5 sm:p-8">
        <Heading as="h2" id="overzicht" className="text-2xl">
          Je bestelling
        </Heading>
        <ul className="mt-4 divide-y divide-line tabular-nums">
          {order.lines.map((line, i) => (
            <li key={i} className="flex justify-between gap-4 py-3">
              <span>
                <span className="font-bold">
                  {line.qty} × {line.name}
                </span>
              </span>
              <span className="text-right font-bold">{formatUsdSrd(line.lineTotalCents)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-4 py-3">
            <span>{order.fulfilment === "pickup" ? "Ophalen in de winkel" : "Bezorging op zaterdag"}</span>
            <span>{order.shippingCents ? formatUsdSrd(order.shippingCents) : "Gratis"}</span>
          </li>
          <li className="flex justify-between gap-4 py-3 text-xl font-bold">
            <span>Totaal</span>
            <span>{formatUsd(order.totalCents, true)}</span>
          </li>
        </ul>
        <p className="text-muted">
          Omgerekend: {formatSrd(order.srd)} of {formatEur(order.eur)}.
        </p>
      </section>

      <p className="mt-8 text-center">
        <Link href="/" className="inline-flex min-h-12 items-center underline underline-offset-4">
          Terug naar de homepage
        </Link>
      </p>
    </div>
  );
}

/** Demo: het resultaat van de demo checkout, direct getoond zonder adres of opslag. */
export function DemoPaymentScreen({ order }: { order: OrderSummary }) {
  return <PaymentScreen order={{ ...order, mode: "demo", orderNumber: null }} />;
}

export function OrderNotFound({ demo = false }: { demo?: boolean }) {
  return (
    <div className="shell max-w-[720px] py-16 text-center">
      <Heading as="h1" className="text-3xl">{demo ? "Geen demobestelling gevonden" : "We kunnen deze bestelling niet tonen"}</Heading>
      <p className="mx-auto mt-4 max-w-[58ch] text-lg text-muted">
        {demo
          ? "Plaats eerst een demobestelling om het betaalscherm te bekijken."
          : "Controleer de link uit je bevestiging. Heb je al besteld en kom je er niet uit? Stuur ons een bericht via WhatsApp, dan helpen we je direct."}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-cta flex h-14 items-center px-8">
          Naar de homepage
        </Link>
        {!demo && (
          <>
            <a href={SITE.whatsapp.url} target="_blank" rel="noopener noreferrer" className="btn-outline flex h-14 items-center px-8 text-lg font-bold">
              WhatsApp ons
            </a>
            <a href={`tel:${SITE.phone.tel}`} className="btn-outline flex h-14 items-center px-8 text-lg font-bold">
              Bel {SITE.phone.display}
            </a>
          </>
        )}
      </div>
    </div>
  );
}
