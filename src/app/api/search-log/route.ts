import { coreConfigured } from "@/lib/server/env";
import { logSearch, searchLogSchema } from "@/lib/server/modules";
import { blocked, readJson } from "@/lib/server/request";

/** Telt een afgeronde zoekopdracht. Altijd 204: de bezoeker hoeft van een fout niets te merken. Aanroepen met sendBeacon. */
export async function POST(req: Request) {
  if (coreConfigured() && !blocked(req, "search-log", 60)) {
    const input = await readJson(req, searchLogSchema);
    if (input) await logSearch(input).catch(() => {});
  }
  return new Response(null, { status: 204 });
}
