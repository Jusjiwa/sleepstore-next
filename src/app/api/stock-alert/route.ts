import type { NextRequest } from "next/server";
import { CoreError } from "@/lib/server/core";
import { coreConfigured } from "@/lib/server/env";
import { addStockAlert, stockAlertSchema } from "@/lib/server/modules";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp, sameOrigin } from "@/lib/server/request";

const reply = (status: number, body: { ok: boolean; code?: string; message?: string }) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Een klant wil een WhatsApp bericht als een uitverkocht product weer binnen is. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return reply(403, { ok: false, code: "origin", message: "Ongeldig verzoek." });
  if (!coreConfigured()) return reply(503, { ok: false, code: "not_ready", message: "Dit kan nu niet. Bel ons gerust op 468 000." });
  const ip = clientIp(req);
  if (!rateLimit(`stock-alert:${ip}`, 20)) return reply(429, { ok: false, code: "rate_limited", message: "Te veel pogingen. Probeer het later opnieuw." });
  const input = stockAlertSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) return reply(400, { ok: false, code: "validation", message: "Vul je WhatsApp nummer in en geef aan dat we je een bericht mogen sturen." });
  try {
    await addStockAlert(input.data, ip);
    return reply(200, { ok: true });
  } catch (e) {
    if (e instanceof CoreError) return reply(e.status, { ok: false, code: e.code, message: e.message });
    throw e;
  }
}
