// Sessie van Mijn account: een ondertekende, httpOnly cookie met alleen het klantnummer en de sessieversie.
// Geen wachtwoorden, geen klantgegevens. Uitloggen op alle apparaten verhoogt de versie in WordPress.
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { getEnv } from "./env";
import type { CoreSession } from "./core";

export const SESSION_COOKIE = "ss_session";
const MAX_AGE = 60 * 60 * 24 * 30;

const sign = (payload: string, secret: string) => createHmac("sha256", secret).update(payload).digest("base64url");

export function encodeSession(s: CoreSession, secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ c: s.customerId, v: s.sessionVersion, e: Math.floor(now / 1000) + MAX_AGE })).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

export function decodeSession(raw: string | undefined, secret: string, now = Date.now()): CoreSession | null {
  if (!raw || secret.length < 32) return null;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload, secret));
  const given = Buffer.from(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const { c, v, e } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (!Number.isSafeInteger(c) || c <= 0 || !Number.isSafeInteger(v) || e < now / 1000) return null;
    return { customerId: c, sessionVersion: v };
  } catch {
    return null;
  }
}

export async function readSession(): Promise<CoreSession | null> {
  await connection(); // de geldigheid hangt van de tijd af, dus nooit vooraf renderen
  return decodeSession((await cookies()).get(SESSION_COOKIE)?.value, getEnv().sessionSecret);
}

export async function writeSession(s: CoreSession) {
  (await cookies()).set(SESSION_COOKIE, encodeSession(s, getEnv().sessionSecret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearSession() {
  (await cookies()).delete(SESSION_COOKIE);
}
