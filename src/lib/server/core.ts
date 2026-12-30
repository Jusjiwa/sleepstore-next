// Client voor de WordPress plugin SleepStore Core (wordpress-plugin/sleepstore-core). Elk verzoek is ondertekend
// met SLEEPSTORE_CORE_SECRET: HMAC SHA256 over tijdstip, methode, pad met gesorteerde query en body.
import "server-only";
import { createHmac } from "node:crypto";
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

export async function core<T>(method: "GET" | "POST", path: string, opts: { query?: Record<string, string | number>; body?: unknown; env?: ServerEnv; fetchImpl?: typeof fetch } = {}): Promise<T> {
  const env = opts.env ?? getEnv();
  const qs = opts.query ? queryString(opts.query) : "";
  const route = `/sleepstore/v1${path}${qs ? `?${qs}` : ""}`;
  const body = opts.body === undefined ? "" : JSON.stringify(opts.body);
  const ts = String(Math.floor(Date.now() / 1000));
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
    throw new CoreError("network", "We konden de winkel nu niet bereiken. Probeer het zo opnieuw.", 503);
  }
  const data = (await res.json().catch(() => null)) as (T & { code?: string; message?: string; data?: Record<string, unknown> }) | null;
  if (!res.ok || data === null) throw new CoreError(data?.code ?? `http_${res.status}`, data?.message ?? "Er ging iets mis. Probeer het opnieuw.", res.status, data?.data ?? {});
  return data;
}
