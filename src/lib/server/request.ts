// Kleine helpers voor route handlers.
import "server-only";
import type { z } from "zod";
import { CoreError } from "./core-error";
import { rateLimit } from "./rate-limit";

/** Kop voor eigen fetch verzoeken. Een andere site kan hem niet meesturen: dat vraagt toestemming (CORS) en die geven we nooit. */
export const EIGEN_KOP = "x-sleepstore";

/**
 * Alleen verzoeken vanaf onze eigen site. Een echte Origin beslist altijd zelf. Een pagina met Referrer-Policy no-referrer kan bij
 * een formulier "Origin: null" sturen; dan telt Sec-Fetch-Site, en op een iPhone van voor iOS 16.4, die die kop niet kent, de Referer
 * of onze eigen kop. Een andere site kan geen van die drie namaken. Ontbreekt alles, dan weigeren we.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host") ?? req.headers.get("x-forwarded-host");
  const own = (url: string) => !!host && URL.canParse(url) && new URL(url).host === host;
  if (origin && origin !== "null") return own(origin);
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  return own(req.headers.get("referer") ?? "") || req.headers.get(EIGEN_KOP) === "1";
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
