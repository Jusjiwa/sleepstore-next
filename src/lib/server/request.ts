// Kleine helpers voor route handlers.
import "server-only";
import type { z } from "zod";
import { CoreError } from "./core-error";
import { rateLimit } from "./rate-limit";

/**
 * Alleen verzoeken vanaf onze eigen origin (Origin host = Host). Het betaalscherm heeft Referrer-Policy no-referrer: een browser mag
 * dan "Origin: null" sturen. Alleen dan telt Sec-Fetch-Site, een kop die een pagina zelf niet kan zetten.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host") ?? req.headers.get("x-forwarded-host");
  if (!origin || origin === "null") return req.headers.get("sec-fetch-site") === "same-origin";
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";

export const json = (status: number, body: object) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export const refuse = (status: number, code: string, message: string) => json(status, { ok: false, code, message });

/** Eigen herkomst en hoe vaak. Null: ga verder. */
export function blocked(req: Request, name: string, limit: number, windowMs?: number): Response | null {
  if (!sameOrigin(req)) return refuse(403, "origin", "Ongeldig verzoek.");
  return rateLimit(`${name}:${clientIp(req)}`, limit, windowMs) ? null : refuse(429, "rate_limited", "Te veel pogingen. Probeer het later opnieuw.");
}

/** Leest een klein JSON verzoek en controleert het. Null bij alles wat niet klopt. */
export async function readJson<S extends z.ZodType>(req: Request, schema: S, maxBytes = 4000): Promise<z.output<S> | null> {
  const raw = await req.text().catch(() => "");
  if (Buffer.byteLength(raw) > maxBytes) return null;
  try {
    return schema.safeParse(JSON.parse(raw)).data ?? null;
  } catch {
    return null;
  }
}

/** Antwoord bij een fout van SleepStore Core. Andere fouten zijn een bug en gaan door naar Next. */
export function failed(e: unknown): Response {
  if (!(e instanceof CoreError)) throw e;
  const { soldOut } = e.data;
  return json(e.status, { ok: false, code: e.code, message: e.message, ...(Array.isArray(soldOut) ? { soldOut: soldOut.map(String) } : {}) });
}
