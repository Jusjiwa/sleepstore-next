"use client";
// Afrekenen op één pagina: vier vakjes, ophalen of bezorgen, het totaal en één knop. Na de bestelling volgt de
// betaalpagina. Bij een fout blijft alles wat de klant invulde staan, en een tweede druk op de knop maakt nooit een
// tweede bestelling (zelfde checkoutId).
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { pauseAnalytics } from "@/lib/ga-client";
import { trackCommerce, trackOrderSubmitted } from "@/lib/meta-client";
import { SITE } from "@/config/site";
import { subtotalCents } from "@/lib/cart";
import { cart, useCart } from "@/lib/cart-store";
import { checkoutRequestSchema, type CheckoutInfo, type CheckoutRequestInput, type CheckoutResponse, type OrderSummary } from "@/lib/checkout-schema";
import { formatEur, formatSrd, formatUsd, usdCentsToEur, usdCentsToSrd } from "@/lib/money";
import { Field, inputClass } from "../Field";
import { PhoneField } from "../PhoneField";
import { HouseIcon, SpinnerIcon, StoreIcon } from "../Icons";
import { DemoPaymentScreen } from "../PaymentScreen";
import { CartLines } from "./CartLines";
import { Heading } from "@/components/Heading";

type Errors = Record<string, string>;
const KEY = "ss_checkout_form_v1";

export function CheckoutForm({ info }: { info: CheckoutInfo }) {
  const router = useRouter();
  const { lines, ready } = useCart();
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", email: "", method: "pickup" as "pickup" | "delivery", street: "", district: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [demoOrder, setDemoOrder] = useState<OrderSummary | null>(null);
  const checkoutId = useRef<string>("");
  const shownAt = useRef(0);

  useEffect(() => {
    checkoutId.current = crypto.randomUUID();
    shownAt.current = performance.now();
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      // Pas na het laden leesbaar (sessionStorage bestaat niet op de server): eenmalig terugzetten is hier bedoeld.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved && typeof saved === "object") setForm((f) => ({ ...f, ...saved }));
    } catch {
      /* niets bewaard */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(KEY, JSON.stringify(form));
    } catch {
      /* opslag geblokkeerd */
    }
  }, [form]);

  const canDeliver = info.deliveryCents !== null;
  const method = canDeliver ? form.method : "pickup";
  const shipping = method === "delivery" ? (info.deliveryCents ?? 0) : 0;
  // InitiateCheckout: één keer, zodra de mand is ingelezen en er iets in zit.
  const started = useRef(false);
  useEffect(() => {
    if (!ready || lines.length === 0 || started.current) return;
    started.current = true;
    trackCommerce("InitiateCheckout", lines);
  }, [ready, lines]);

  const subtotal = subtotalCents(lines);
  const total = subtotal + shipping;
  const set = (k: keyof typeof form) => (v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [`customer.${k}`]: "", [`fulfilment.${k}`]: "" }));
  };

  if (demoOrder) return <DemoPaymentScreen order={demoOrder} />;
  if (ready && lines.length === 0) {
    return (
      <div className="shell grid min-h-[60dvh] place-content-center gap-5 py-20 text-center">
        <Heading as="h1" className="font-display text-4xl">Je winkelmand is leeg</Heading>
        <p className="text-lg text-muted">Kies eerst een product. Daarna reken je hier af.</p>
        <Link href="/" className="btn-cta mx-auto inline-flex h-14 items-center px-8">Naar de winkel</Link>
      </div>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const payload: CheckoutRequestInput = {
      checkoutId: checkoutId.current,
      lines: lines.map((l) => ({ productId: l.productId, variationId: l.variationId, qty: l.qty })),
      customer: { firstName: form.firstName, lastName: form.lastName, phone: form.phone, email: form.email },
      fulfilment: method === "delivery" ? { method, street: form.street, district: form.district } : { method },
      expectedTotalCents: total,
      consent: "unset",
      sourceUrl: location.href.startsWith("https://") ? location.href.slice(0, 300) : undefined,
      website: "",
      elapsedMs: Math.round(performance.now() - shownAt.current),
    };
    const check = checkoutRequestSchema.safeParse(payload);
    if (!check.success) {
      const next: Errors = {};
      for (const i of check.error.issues) next[i.path.join(".")] ??= i.message;
      setErrors(next);
      setMessage("Controleer de gemarkeerde velden.");
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = (await res.json()) as CheckoutResponse;
      if (data.ok) {
        cart.clear();
        sessionStorage.removeItem(KEY);
        if (data.mode === "live") {
          // Een echte, nog onbetaalde order: eigen gebeurtenis, nadrukkelijk geen Purchase. Daarna gaat Google Analytics
          // uit, want de betaalpagina heeft een ordersleutel in het adres.
          trackOrderSubmitted({ orderNumber: String(data.order.orderNumber), totalCents: data.order.totalCents });
          pauseAnalytics();
          router.push(data.redirect);
        }
        else setDemoOrder(data.order);
        return;
      }
      setErrors(data.fields ?? {});
      setMessage(data.message);
    } catch {
      setMessage("Geen verbinding. Controleer je internet en druk opnieuw op bestellen. Je bestelling wordt niet dubbel geplaatst.");
    } finally {
      setBusy(false);
    }
  }

  const err = (k: string) => errors[k] || undefined;
  const aria = (k: string) => ({ "aria-invalid": !!errors[k] || undefined, "aria-describedby": errors[k] ? `${k.split(".").pop()}-error` : undefined });

  return (
    <form onSubmit={submit} noValidate className="shell grid gap-10 pb-20 pt-6 lg:grid-cols-[1fr_26rem] lg:gap-16 lg:pt-10">
      <div className="grid content-start gap-8">
        <Heading as="h1" className="font-display text-4xl lg:text-5xl">Afrekenen</Heading>
        {info.demo && <p className="rounded-xl bg-sand px-4 py-3 text-lg">Demo: je kunt alles proberen. Er wordt geen echte bestelling geplaatst.</p>}
        {!info.open && <p role="alert" className="rounded-xl bg-sand px-4 py-3 text-lg">Online bestellen kan nu even niet. Bestel via WhatsApp of kom langs in de winkel.</p>}

        <fieldset className="grid gap-5">
          <legend className="mb-4 font-display text-2xl">1. Je gegevens</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="firstName" label="Voornaam" error={err("customer.firstName")}>
              <input id="firstName" autoComplete="given-name" value={form.firstName} onChange={(e) => set("firstName")(e.target.value)} className={inputClass} {...aria("customer.firstName")} />
            </Field>
            <Field id="lastName" label="Achternaam" error={err("customer.lastName")}>
              <input id="lastName" autoComplete="family-name" value={form.lastName} onChange={(e) => set("lastName")(e.target.value)} className={inputClass} {...aria("customer.lastName")} />
            </Field>
          </div>
          <Field id="phone" label="Telefoonnummer" hint="Voor vragen over je bestelling, bij voorkeur WhatsApp." error={err("customer.phone")}>
            <PhoneField id="phone" onValue={set("phone")} {...aria("customer.phone")} />
          </Field>
          <Field id="email" label="E-mailadres" hint="Hier sturen we je bevestiging en factuur naartoe." error={err("customer.email")}>
            <input id="email" type="email" inputMode="email" autoComplete="email" value={form.email} onChange={(e) => set("email")(e.target.value)} className={inputClass} {...aria("customer.email")} />
          </Field>
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="mb-4 font-display text-2xl">2. Ophalen of bezorgen</legend>
          <label className="tile flex cursor-pointer gap-4 rounded-2xl p-5">
            <input type="radio" name="method" checked={method === "pickup"} onChange={() => set("method")("pickup")} className="mt-1.5 h-5 w-5" />
            <span className="grid gap-1">
              <span className="flex items-center gap-2 text-lg font-bold"><StoreIcon className="h-5 w-5" />Gratis ophalen in de winkel</span>
              <span className="text-muted">{SITE.address.line1} ({SITE.address.line2}), {SITE.address.city}. {SITE.hours}.</span>
            </span>
          </label>
          <label className={`tile flex gap-4 rounded-2xl p-5 ${canDeliver ? "cursor-pointer" : "opacity-60"}`}>
            <input type="radio" name="method" disabled={!canDeliver} checked={method === "delivery"} onChange={() => set("method")("delivery")} className="mt-1.5 h-5 w-5" />
            <span className="grid gap-1">
              <span className="flex items-center gap-2 text-lg font-bold"><HouseIcon className="h-5 w-5" />Bezorgen op zaterdag{canDeliver && <span className="font-normal text-muted">, {formatUsd(info.deliveryCents!)}</span>}</span>
              <span className="text-muted">{canDeliver ? "Alleen binnen Paramaribo." : "Bezorgen kan nu even niet. Kies ophalen."}</span>
            </span>
          </label>
          {method === "delivery" && (
            <div className="grid gap-5 rounded-2xl bg-sand p-5">
              <Field id="street" label="Straat en huisnummer" error={err("fulfilment.street")}>
                <input id="street" autoComplete="address-line1" value={form.street} onChange={(e) => set("street")(e.target.value)} className={inputClass} {...aria("fulfilment.street")} />
              </Field>
              <Field id="district" label="Wijk of herkenningspunt (mag leeg)">
                <input id="district" autoComplete="address-line2" value={form.district} onChange={(e) => set("district")(e.target.value)} className={inputClass} />
              </Field>
            </div>
          )}
        </fieldset>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      </div>

      <aside className="grid content-start gap-5 lg:sticky lg:top-24">
        <div className="rounded-3xl border border-line p-5 sm:p-6">
          <Heading as="h2" className="font-display text-2xl">Je bestelling</Heading>
          <div className="mt-3"><CartLines lines={lines} editable /></div>
          {errors.lines && <p role="alert" className="mt-2 font-bold text-accent">{errors.lines}</p>}
          <dl className="mt-4 grid gap-2 border-t border-line pt-4 text-lg tabular-nums">
            <div className="flex justify-between"><dt>Producten</dt><dd>{formatUsd(subtotal)}</dd></div>
            <div className="flex justify-between"><dt>{method === "delivery" ? "Bezorgen" : "Ophalen"}</dt><dd>{shipping ? formatUsd(shipping) : "Gratis"}</dd></div>
            <div className="mt-2 flex items-baseline justify-between border-t border-line pt-3"><dt className="font-bold">Totaal</dt><dd className="font-display text-3xl">{formatUsd(total)}</dd></div>
            <dd className="text-right text-muted">{formatSrd(usdCentsToSrd(total))} of {formatEur(usdCentsToEur(total))}</dd>
          </dl>
        </div>
        <p className="rounded-2xl bg-sand p-5 text-lg">Je betaalt na het bestellen per bankoverschrijving. Je bestelling is pas definitief als je betaling binnen is.</p>
        {message && <p role="alert" className="font-bold text-accent">{message}</p>}
        <button type="submit" disabled={busy || !info.open || !ready || lines.length === 0} className="btn-cta flex h-16 w-full items-center justify-center gap-3 text-lg">
          {busy && <SpinnerIcon className="h-5 w-5 animate-spin" />}
          {busy ? "Bezig met bestellen" : `Bestellen voor ${formatUsd(total)}`}
        </button>
        <p className="text-center text-muted">Geen account nodig.</p>
      </aside>
    </form>
  );
}

