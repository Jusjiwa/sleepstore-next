import type { NextRequest } from "next/server";
import { coreConfigured } from "@/lib/server/env";
import { logSearch, searchLogSchema } from "@/lib/server/modules";
import { rateLimit } from "@/lib/server/rate-limit";
import { clientIp, sameOrigin } from "@/lib/server/request";

/** Telt een afgeronde zoekopdracht. Altijd 204: de bezoeker hoeft van een fout niets te merken. Aanroepen met sendBeacon. */
export async function POST(req: NextRequest) {
  const done = new Response(null, { status: 204 });
  if (!sameOrigin(req) || !coreConfigured() || !rateLimit(`search-log:${clientIp(req)}`, 60)) return done;
  const input = searchLogSchema.safeParse(await req.json().catch(() => null));
  if (input.success) await logSearch(input.data).catch(() => {});
  return done;
}
