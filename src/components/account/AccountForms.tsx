"use client";
// Formulieren van Mijn account. Elk formulier praat met een server action; zonder JavaScript werkt het ook.
import Link from "next/link";
import { useActionState, useState } from "react";
import { confirmReset, loginWithPassword, register, requestCode, requestReset, updateProfile, verifyCode, type FormState } from "@/app/(prive)/account/actions";
import { Field, inputClass } from "../Field";
import { PhoneField } from "../PhoneField";
import { SpinnerIcon } from "../Icons";

const INITIAL: FormState = {};

function Submit({ busy, children }: { busy: boolean; children: string }) {
  return (
    <button type="submit" disabled={busy} className="btn-cta flex h-14 w-full items-center justify-center gap-3 text-lg">
      {busy && <SpinnerIcon className="h-5 w-5 animate-spin" />}
      {children}
    </button>
  );
}

function Notice({ state }: { state: FormState }) {
  if (state.error) return <p role="alert" className="rounded-xl bg-sand px-4 py-3 font-bold text-accent">{state.error}</p>;
  if (state.done) return <p role="status" className="rounded-xl bg-sand px-4 py-3 font-bold text-ok">{state.done}</p>;
  return null;
}

const invalid = (state: FormState, k: string) => ({ "aria-invalid": !!state.fields?.[k] || undefined });

/** Inloggen. Standaard met een code per mail (geen wachtwoord onthouden), of met je wachtwoord. */
export function LoginForm() {
  const [mode, setMode] = useState<"code" | "password">("code");
  const [codeState, codeAction, codeBusy] = useActionState(requestCode, INITIAL);
  const [verifyState, verifyAction, verifyBusy] = useActionState(verifyCode, INITIAL);
  const [pwState, pwAction, pwBusy] = useActionState(loginWithPassword, INITIAL);
  const sentTo = verifyState.codeSentTo ?? codeState.codeSentTo;

  return (
    <div className="grid gap-6">
      <div role="tablist" aria-label="Manier van inloggen" className="grid grid-cols-2 gap-2 rounded-full bg-sand p-1.5">
        {(["code", "password"] as const).map((m) => (
          <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`h-12 rounded-full text-lg ${mode === m ? "bg-paper font-bold shadow-sm" : "text-muted"}`}>
            {m === "code" ? "Met een code" : "Met wachtwoord"}
          </button>
        ))}
      </div>

      {mode === "code" && !sentTo && (
        <form action={codeAction} className="grid gap-5">
          <p className="text-lg text-muted">We mailen je een code van 6 cijfers. Geen wachtwoord nodig.</p>
          <Field id="email" label="E-mailadres" error={codeState.fields?.email}>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required className={inputClass} {...invalid(codeState, "email")} />
          </Field>
          <Notice state={codeState} />
          <Submit busy={codeBusy}>Stuur mij een code</Submit>
        </form>
      )}

      {mode === "code" && sentTo && (
        <form action={verifyAction} className="grid gap-5">
          <p className="text-lg">We hebben een code gestuurd naar <span className="font-bold">{sentTo}</span>. Kijk ook bij je spam.</p>
          <input type="hidden" name="email" value={sentTo} />
          <Field id="code" label="Code van 6 cijfers" error={verifyState.fields?.code}>
            <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required className={`${inputClass} text-center text-2xl tracking-[0.4em]`} {...invalid(verifyState, "code")} />
          </Field>
          <Notice state={verifyState} />
          <Submit busy={verifyBusy}>Inloggen</Submit>
        </form>
      )}

      {mode === "password" && (
        <form action={pwAction} className="grid gap-5">
          <Field id="email-pw" label="E-mailadres" error={pwState.fields?.email}>
            <input id="email-pw" name="email" type="email" inputMode="email" autoComplete="email" required className={inputClass} {...invalid(pwState, "email")} />
          </Field>
          <Field id="password" label="Wachtwoord">
            <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
          </Field>
          <Notice state={pwState} />
          <Submit busy={pwBusy}>Inloggen</Submit>
          <Link href="/account/wachtwoord" className="text-center text-lg underline underline-offset-4">Wachtwoord vergeten?</Link>
        </form>
      )}
    </div>
  );
}

export function RegisterForm() {
  const [state, action, busy] = useActionState(register, INITIAL);
  const [phone, setPhone] = useState("");
  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="firstName" label="Voornaam" error={state.fields?.firstName}>
          <input id="firstName" name="firstName" autoComplete="given-name" required className={inputClass} {...invalid(state, "firstName")} />
        </Field>
        <Field id="lastName" label="Achternaam" error={state.fields?.lastName}>
          <input id="lastName" name="lastName" autoComplete="family-name" required className={inputClass} {...invalid(state, "lastName")} />
        </Field>
      </div>
      <Field id="reg-email" label="E-mailadres" error={state.fields?.email}>
        <input id="reg-email" name="email" type="email" inputMode="email" autoComplete="email" required className={inputClass} {...invalid(state, "email")} />
      </Field>
      <Field id="reg-phone" label="Telefoonnummer" error={state.fields?.phone}>
        <PhoneField id="reg-phone" onValue={setPhone} {...invalid(state, "phone")} />
      </Field>
      <input type="hidden" name="phone" value={phone} />
      <Field id="new-password" label="Kies een wachtwoord" hint="Minstens 8 tekens." error={state.fields?.password}>
        <input id="new-password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} {...invalid(state, "password")} />
      </Field>
      <Notice state={state} />
      <Submit busy={busy}>Account aanmaken</Submit>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, busy] = useActionState(requestReset, INITIAL);
  return (
    <form action={action} className="grid gap-5">
      <Field id="reset-email" label="E-mailadres" error={state.fields?.email}>
        <input id="reset-email" name="email" type="email" inputMode="email" autoComplete="email" required className={inputClass} {...invalid(state, "email")} />
      </Field>
      <Notice state={state} />
      <Submit busy={busy}>Stuur mij een link</Submit>
    </form>
  );
}

export function ResetConfirmForm({ login, resetKey }: { login: string; resetKey: string }) {
  const [state, action, busy] = useActionState(confirmReset, INITIAL);
  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="login" value={login} />
      <input type="hidden" name="key" value={resetKey} />
      <Field id="reset-password" label="Nieuw wachtwoord" hint="Minstens 8 tekens." error={state.fields?.password}>
        <input id="reset-password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} {...invalid(state, "password")} />
      </Field>
      <Notice state={state} />
      <Submit busy={busy}>Wachtwoord opslaan</Submit>
    </form>
  );
}

export function ProfileForm({ me }: { me: { firstName: string; lastName: string; phone: string; street: string; district: string } }) {
  const [state, action, busy] = useActionState(updateProfile, INITIAL);
  return (
    <form action={action} className="grid gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="p-first" label="Voornaam">
          <input id="p-first" name="firstName" defaultValue={me.firstName} autoComplete="given-name" className={inputClass} />
        </Field>
        <Field id="p-last" label="Achternaam">
          <input id="p-last" name="lastName" defaultValue={me.lastName} autoComplete="family-name" className={inputClass} />
        </Field>
      </div>
      <Field id="p-phone" label="Telefoonnummer" hint="Met landcode, bijvoorbeeld +597 8123456." error={state.fields?.phone}>
        <input id="p-phone" name="phone" type="tel" defaultValue={me.phone} autoComplete="tel" className={inputClass} {...invalid(state, "phone")} />
      </Field>
      <Field id="p-street" label="Straat en huisnummer (voor bezorgen in Paramaribo)">
        <input id="p-street" name="street" defaultValue={me.street} autoComplete="address-line1" className={inputClass} />
      </Field>
      <Field id="p-district" label="Wijk of herkenningspunt">
        <input id="p-district" name="district" defaultValue={me.district} autoComplete="address-line2" className={inputClass} />
      </Field>
      <Notice state={state} />
      <Submit busy={busy}>Gegevens opslaan</Submit>
    </form>
  );
}
