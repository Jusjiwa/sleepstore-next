"use server";
// Formulieren van Mijn account. Werken ook zonder JavaScript (gewone formulierpost).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { core, CoreError, type CoreSession } from "@/lib/server/core";
import { coreConfigured } from "@/lib/server/env";
import { loginStep } from "@/lib/server/login";
import { rateLimit } from "@/lib/server/rate-limit";
import { clearSession, readSession, writeSession } from "@/lib/server/session";
import { phoneProblem } from "@/lib/phone";

export interface FormState {
  error?: string;
  fields?: Record<string, string>;
  /** Na het aanvragen van een code: het adres waar hij naartoe ging. */
  codeSentTo?: string;
  done?: string;
}

const NOT_READY = "Inloggen werkt zodra de nieuwe site aan de winkel gekoppeld is. Bestellen zonder account kan altijd.";
const email = z.string().trim().toLowerCase().max(120).pipe(z.email("Vul een geldig e-mailadres in."));
const field = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const ip = async () => (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || undefined;
const message = (e: unknown) => (e instanceof CoreError ? e.message : "Er ging iets mis. Probeer het opnieuw.");

async function start(session: CoreSession, next = "/account"): Promise<never> {
  await writeSession(session);
  redirect(next);
}

export async function loginWithPassword(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const e = email.safeParse(field(fd, "email"));
  if (!e.success) return { fields: { email: "Vul een geldig e-mailadres in." } };
  if (!rateLimit(`login:${e.data}`, 10)) return { error: "Te veel pogingen. Probeer het over een kwartier opnieuw." };
  let session: CoreSession;
  try {
    session = await core<CoreSession>("POST", "/auth/login", { body: { email: e.data, password: field(fd, "password") } });
  } catch (err) {
    return { error: message(err) };
  }
  return start(session);
}

export async function requestCode(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const e = email.safeParse(field(fd, "email"));
  if (!e.success) return { fields: { email: "Vul een geldig e-mailadres in." } };
  const r = await loginStep({ step: "start", channel: "mail", target: e.data }, await ip());
  // Net een code gestuurd: die werkt nog, dus door naar het invullen.
  if (!r.ok && r.code !== "ssc_resend") return { error: r.message };
  return { codeSentTo: e.data };
}

export async function verifyCode(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const to = field(fd, "email");
  const code = field(fd, "code").replace(/\D/g, "");
  if (code.length !== 6) return { codeSentTo: to, fields: { code: "De code heeft 6 cijfers." } };
  const r = await loginStep({ step: "verify", code });
  if (!r.ok) return { codeSentTo: to, error: r.message };
  // Het adres is nu van deze bezoeker, dus dit mag gezegd worden.
  if (r.step !== "done") return { error: "Er is nog geen account met dit e-mailadres. Maak hieronder een account aan." };
  redirect("/account");
}

const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Vul je voornaam in.").max(60),
  lastName: z.string().trim().min(1, "Vul je achternaam in.").max(60),
  email,
  phone: z.string().trim().superRefine((v, ctx) => {
    const p = phoneProblem(v);
    if (p) ctx.addIssue({ code: "custom", message: p });
  }),
  password: z.string().min(8, "Kies een wachtwoord van minstens 8 tekens.").max(200),
});

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const r = registerSchema.safeParse(Object.fromEntries(["firstName", "lastName", "email", "phone", "password"].map((k) => [k, field(fd, k)])));
  if (!r.success) {
    const fields: Record<string, string> = {};
    for (const i of r.error.issues) fields[String(i.path[0])] ??= i.message;
    return { fields };
  }
  let session: CoreSession;
  try {
    session = await core<CoreSession>("POST", "/register", { body: r.data });
  } catch (err) {
    return { error: message(err) };
  }
  return start(session);
}

export async function requestReset(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const e = email.safeParse(field(fd, "email"));
  if (!e.success) return { fields: { email: "Vul een geldig e-mailadres in." } };
  try {
    await core("POST", "/auth/reset", { body: { email: e.data } });
  } catch (err) {
    return { error: message(err) };
  }
  return { done: `Als er een account is met ${e.data}, staat er nu een mail met een link in je inbox.` };
}

export async function confirmReset(_: FormState, fd: FormData): Promise<FormState> {
  if (!coreConfigured()) return { error: NOT_READY };
  const password = field(fd, "password");
  if (password.length < 8) return { fields: { password: "Kies een wachtwoord van minstens 8 tekens." } };
  let session: CoreSession;
  try {
    session = await core<CoreSession>("POST", "/auth/reset/confirm", { body: { login: field(fd, "login"), key: field(fd, "key"), password } });
  } catch (err) {
    return { error: message(err) };
  }
  return start(session);
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const s = await readSession();
  if (!s || !coreConfigured()) redirect("/account");
  const phone = field(fd, "phone");
  const problem = phone ? phoneProblem(phone) : null;
  if (problem) return { fields: { phone: problem } };
  try {
    await core("POST", "/me", {
      query: { customer: s.customerId, v: s.sessionVersion },
      body: { firstName: field(fd, "firstName").trim(), lastName: field(fd, "lastName").trim(), phone, street: field(fd, "street").trim(), district: field(fd, "district").trim() },
    });
  } catch (err) {
    return { error: message(err) };
  }
  return { done: "Je gegevens zijn opgeslagen." };
}

export async function logout(fd: FormData) {
  const s = await readSession();
  if (s && fd.get("everywhere") === "1" && coreConfigured()) {
    await core("POST", "/auth/logout-all", { query: { customer: s.customerId, v: s.sessionVersion } }).catch(() => {});
  }
  await clearSession();
  redirect("/account");
}
