import type { NextRequest } from "next/server";
import type { CheckoutResponse } from "@/lib/checkout-schema";
import { processCheckout } from "@/lib/server/checkout";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp, sameOrigin } from "@/lib/server/request";
import { readSession } from "@/lib/server/session";

/** Ruimte voor de winkel om te antwoorden; een bestelling mag nooit halverwege worden afgekapt. */
export const maxDuration = 180;

const MAX_BODY = 20_000;
const STATUS: Record<string, number> = { validation: 400, price_changed: 409, points_changed: 409, already_placed: 409, out_of_stock: 409, rate_limited: 429, unavailable: 503, not_live: 503 };
const reply = (r: CheckoutResponse) => Response.json(r, { status: r.ok ? 200 : (STATUS[r.code] ?? 400), headers: { "Cache-Control": "no-store" } });
const invalid = () => reply({ ok: false, code: "validation", message: "Ongeldig verzoek." });

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return Response.json({ ok: false, code: "validation", message: "Ongeldig verzoek." }, { status: 403 });
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) return invalid();
  const ip = clientIp(req);
  if (!rateLimit(`checkout:${ip}`, 15)) return reply({ ok: false, code: "rate_limited", message: "Te veel pogingen. Wacht een paar minuten en probeer het opnieuw." });
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BODY) return invalid();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return invalid();
  }
  const result = await processCheckout(body, { session: await readSession(), ip, userAgent: req.headers.get("user-agent") ?? undefined, fbp: req.cookies.get("_fbp")?.value, fbc: req.cookies.get("_fbc")?.value });
  return reply(result);
}
