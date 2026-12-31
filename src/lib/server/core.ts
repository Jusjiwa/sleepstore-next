// Client voor de WordPress plugin SleepStore Core (wordpress-plugin/sleepstore-core). Elk verzoek is ondertekend
// met SLEEPSTORE_CORE_SECRET: HMAC SHA256 over tijdstip, methode, pad met gesorteerde query en body.
import "server-only";
import { createHmac } from "node:crypto";
import type { CoreMethod, CorePath } from "./core-routes";
import { getEnv, type ServerEnv } from "./env";

export class CoreError extends Error {
  constructor(public code: string, message: string, public status: number, public data: Record<string, unknown> = {}) {
    super(message);
  }
}

export interface CoreSession {
  customerId: number;
  sessionVersion: number;
}

export function signCore(secret: string, ts: string, method: string, pathWithQuery: string, body: string) {
  return createHmac("sha256", secret).update(`${ts}\n${method}\n${pathWithQuery}\n${body}`).digest("hex");
}

/** Query alleen met cijfers en simpele waarden; gesorteerd zoals de plugin het controleert. */
const queryString = (q: Record<string, string | number>) =>
  Object.keys(q)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(q[k]))}`)
    .join("&");

export async function core<T, M extends CoreMethod = CoreMethod>(method: M, path: CorePath<M>, opts: { query?: Record<string, string | number>; body?: unknown; env?: ServerEnv; fetchImpl?: typeof fetch } = {}): Promise<T> {
  const env = opts.env ?? getEnv();
  const qs = opts.query ? queryString(opts.query) : "";
  const route = `/sleepstore/v1${path}${qs ? `?${qs}` : ""}`;
  const body = opts.body === undefined ? "" : JSON.stringify(opts.body);
  const ts = String(Math.floor(Date.now() / 1000));
  const unavailable = () => new CoreError("network", "We konden de winkel nu niet bereiken. Probeer het zo opnieuw.", 503);
  let res: Response;
  try {
    res = await (opts.fetchImpl ?? fetch)(`${env.woo.url}/wp-json${route}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {}),
        "X-SSC-Timestamp": ts,
        "X-SSC-Signature": signCore(env.core.secret, ts, method, route, body),
      },
      body: body || undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw unavailable();
  }
  const data = (await res.json().catch(() => null)) as (T & { code?: string; message?: string; data?: Record<string, unknown> }) | null;
  if (res.ok && data !== null) return data;
  // Alleen een antwoord van SleepStore Core zelf is voor de klant bedoeld. Staat de plugin even uit, is hij kapot of kloppen de
  // sleutels niet, dan antwoordt WordPress in het Engels met 401, 404 of 500. Dat is een storing: niemand mag daardoor uitgelogd lijken.
  if (typeof data?.code !== "string" || !data.code.startsWith("ssc_")) throw unavailable();
  throw new CoreError(data.code, data.message ?? "Er ging iets mis. Probeer het opnieuw.", res.status, data.data ?? {});
}
