// Inloggen met een code via WhatsApp of mail, in stappen. De tokens van SleepStore Core blijven in een httpOnly cookie:
// de browser ziet alleen welke stap nu komt. Er is één route voor iedereen, zodat nergens blijkt of een nummer of
// mailadres al een account heeft.
import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { cacheLife } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { nietBewaren } from "./bewaren";
import { core, CoreError, type CoreSession } from "./core";
import type { CorePath } from "./core-routes";
import { sessionSecret } from "./env";
import { readSession, writeSession } from "./session";

const COOKIE = "ss_login";
const DEVICE = "ss_device";
const secure = process.env.NODE_ENV === "production";
const text = (max: number) => z.string().trim().max(max);

export const loginSchema = z.discriminatedUnion("step", [
  /** Welke manieren er zijn: { wa, countries }. */
  z.object({ step: z.literal("methods") }),
  /** Code sturen. Mail na een goede WhatsApp code telt als extra bewijs voor dat nummer. */
  z.object({ step: z.literal("start"), channel: z.enum(["wa", "mail"]), target: text(120).min(3) }),
  z.object({ step: z.literal("verify"), code: text(12) }),
  /** Extra bewijs met een oud bestelnummer. */
  z.object({ step: z.literal("order"), order: text(20).min(1) }),
  /** Nieuw account, of na "proof" toch opnieuw beginnen. phone alleen nodig als er geen nummer is bevestigd. */
  z.object({
    step: z.literal("complete"),
    firstName: text(60).min(1),
    lastName: text(60).min(1),
    email: text(120).optional(),
    phone: text(30).optional(),
    waMarketing: z.boolean().optional(),
    mailMarketing: z.boolean().optional(),
  }),
  // Alleen ingelogd: nummer of mailadres wijzigen.
  z.object({ step: z.literal("phone_start"), phone: text(30).min(6), via: z.enum(["old", "mail"]).default("old") }),
  z.object({ step: z.literal("phone_confirm"), newCode: text(12), oldCode: text(12).optional() }),
  z.object({ step: z.literal("email_start"), email: text(120).min(3) }),
  z.object({ step: z.literal("email_confirm"), code: text(12) }),
]);
export type LoginInput = z.infer<typeof loginSchema>;

/** Wat de browser terugkrijgt. "proof": vraag een code per mail of een oud bestelnummer, of begin opnieuw met een naam. */
export type LoginResult =
  | { ok: true; step: "methods"; wa: boolean; countries: string[] }
  | { ok: true; step: "code"; expiresIn: number; resendIn: number; needsOld?: boolean }
  | { ok: true; step: "name"; firstName?: string; lastName?: string }
  | { ok: true; step: "proof" }
  | { ok: true; step: "done" }
  | { ok: false; code: string; message: string; status: number; retryAfter?: number; field?: "old" | "new" };

interface Started { token: string; expiresIn: number; resendIn: number }
type Outcome = ({ status: "session" } & CoreSession) | { status: "name"; firstName?: string; lastName?: string } | { status: "proof" };

/** t: lopende code, ok: die code was goed, p: eerder bevestigd nummer waar deze mailcode bij hoort, o: code voor het oude nummer. */
interface Flow { t: string; ok?: boolean; p?: string; o?: string }

const EXPIRED: LoginResult = { ok: false, code: "ssc_expired", message: "Dit duurde te lang. Vraag een nieuwe code aan.", status: 401 };

async function readFlow(): Promise<Flow | null> {
  try {
    const f = JSON.parse((await cookies()).get(COOKIE)?.value ?? "") as Flow;
    return typeof f?.t === "string" ? f : null;
  } catch {
    return null;
  }
}

async function writeFlow(f: Flow) {
  (await cookies()).set(COOKIE, JSON.stringify(f), { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 1800 });
}

/** Bezoeker en internetadres gaan alleen als onherkenbare code naar de winkel, voor de limieten. */
async function visitor(ip?: string) {
  const jar = await cookies();
  let device = jar.get(DEVICE)?.value;
  if (!device || device.length > 60) {
    device = randomUUID();
    jar.set(DEVICE, device, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  }
  const hash = (v: string) => createHmac("sha256", sessionSecret()).update(v).digest("hex");
  return { visitor: hash(`device:${device}`), ...(ip && ip !== "unknown" ? { ip: hash(`ip:${ip}`) } : {}) };
}

async function finish(session: CoreSession): Promise<LoginResult> {
  await writeSession({ customerId: session.customerId, sessionVersion: session.sessionVersion });
  (await cookies()).delete(COOKIE);
  return { ok: true, step: "done" };
}

async function outcome(o: Outcome, flow: Flow): Promise<LoginResult> {
  if (o.status === "session") return finish(o);
  await writeFlow({ ...flow, ok: true });
  return o.status === "proof" ? { ok: true, step: "proof" } : { ok: true, step: "name", firstName: o.firstName, lastName: o.lastName };
}

const wegen = () => core<{ wa: boolean; countries: string[] }>("GET", "/auth/methods");
async function bewaardeWegen() {
  "use cache";
  try {
    const v = await wegen();
    cacheLife({ stale: 60, revalidate: 60, expire: 3600 });
    return v;
  } catch (e) {
    return nietBewaren(e);
  }
}
/** Welke manieren er zijn, voor het inlogscherm dat vooraf klaarstaat: voor iedereen gelijk, hoogstens een minuut oud. null: onbekend. */
export const getInlogwegen = () => bewaardeWegen().catch(() => null);

async function run(input: LoginInput, ip?: string): Promise<LoginResult> {
  const post = <T>(path: CorePath<"POST">, body: unknown, session?: CoreSession) => core<T>("POST", path, { body: { ...(body as object), ...(session ? { customer: session.customerId, v: session.sessionVersion } : {}) } });
  const code = ({ expiresIn, resendIn }: Started): LoginResult => ({ ok: true, step: "code", expiresIn, resendIn });

  switch (input.step) {
    case "methods":
      return { ok: true, step: "methods", ...(await wegen()) };
    case "start": {
      const prev = await readFlow();
      const parent = input.channel === "mail" ? (prev?.p ?? (prev?.ok ? prev.t : undefined)) : undefined;
      const s = await post<Started>("/auth/start", { channel: input.channel, target: input.target, parent, ...(await visitor(ip)) });
      await writeFlow({ t: s.token, p: parent });
      return code(s);
    }
    case "verify": {
      const f = await readFlow();
      return f ? outcome(await post<Outcome>("/auth/verify", { token: f.t, code: input.code }), f) : EXPIRED;
    }
    case "order": {
      const f = await readFlow();
      return f ? outcome(await post<Outcome>("/auth/order", { token: f.p ?? f.t, order: input.order }), f) : EXPIRED;
    }
    case "complete": {
      const f = await readFlow();
      if (!f) return EXPIRED;
      // Begon iemand aan bewijs per mail maar maakte hij dat niet af, dan geldt het nummer.
      return outcome(await post<Outcome>("/auth/complete", { ...input, token: f.ok ? f.t : (f.p ?? f.t) }), f);
    }
  }

  const session = await readSession();
  if (!session) return { ok: false, code: "ssc_session", message: "Log eerst in.", status: 401 };
  switch (input.step) {
    case "phone_start": {
      const s = await post<{ new: Started; old?: Started }>("/me/phone/start", { phone: input.phone, via: input.via, ...(await visitor(ip)) }, session);
      await writeFlow({ t: s.new.token, o: s.old?.token });
      return { ok: true, step: "code", expiresIn: s.new.expiresIn, resendIn: s.new.resendIn, needsOld: !!s.old };
    }
    case "phone_confirm": {
      const f = await readFlow();
      return f ? finish(await post<CoreSession>("/me/phone/confirm", { newToken: f.t, newCode: input.newCode, oldToken: f.o, oldCode: input.oldCode }, session)) : EXPIRED;
    }
    case "email_start": {
      const s = await post<Started>("/me/email/start", { email: input.email, ...(await visitor(ip)) }, session);
      await writeFlow({ t: s.token });
      return code(s);
    }
    case "email_confirm": {
      const f = await readFlow();
      return f ? finish(await post<CoreSession>("/me/email/confirm", { token: f.t, code: input.code }, session)) : EXPIRED;
    }
  }
}

/** Voert één stap uit. Voor de route /api/account/login en de formulieren van Mijn account. */
export async function loginStep(input: LoginInput, ip?: string): Promise<LoginResult> {
  try {
    return await run(input, ip);
  } catch (e) {
    if (!(e instanceof CoreError)) throw e;
    // Een verlopen nummer mag een nieuwe poging niet in de weg zitten.
    if (e.code === "ssc_expired") (await cookies()).delete(COOKIE);
    const { retryAfter, field } = e.data;
    return { ok: false, code: e.code, message: e.message, status: e.status, ...(typeof retryAfter === "number" ? { retryAfter } : {}), ...(field === "old" || field === "new" ? { field } : {}) };
  }
}
