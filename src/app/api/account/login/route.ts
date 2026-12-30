import type { NextRequest } from "next/server";
import { coreConfigured } from "@/lib/server/env";
import { loginSchema, loginStep, type LoginResult } from "@/lib/server/login";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp, sameOrigin } from "@/lib/server/request";

const reply = (r: LoginResult) => {
  if (r.ok) return Response.json(r, { headers: { "Cache-Control": "no-store" } });
  const { status, ...body } = r;
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
};
const refuse = (status: number, code: string, message: string) => reply({ ok: false, code, message, status });

/** Eén adres voor alle stappen van inloggen en van nummer of mailadres wijzigen; zie loginSchema. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return refuse(403, "origin", "Ongeldig verzoek.");
  if (!coreConfigured()) return refuse(503, "not_ready", "Inloggen kan nu niet. Bestellen zonder account kan altijd.");
  const ip = clientIp(req);
  if (!rateLimit(`login:${ip}`, 60)) return refuse(429, "rate_limited", "Te veel pogingen. Wacht een paar minuten en probeer het opnieuw.");
  const raw = await req.text();
  if (raw.length > 4000) return refuse(400, "validation", "Ongeldig verzoek.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return refuse(400, "validation", "Ongeldig verzoek.");
  }
  const input = loginSchema.safeParse(body);
  if (!input.success) return refuse(400, "validation", "Controleer wat je hebt ingevuld.");
  return reply(await loginStep(input.data, ip));
}
