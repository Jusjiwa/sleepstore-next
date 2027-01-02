import { coreConfigured } from "@/lib/server/env";
import { logRecommendations, recoLogSchema } from "@/lib/server/modules";
import { blocked, readJson } from "@/lib/server/request";

/** Telt getoonde en toegevoegde aanbevelingen, hooguit 20 per keer. Altijd 204, zonder klant of bezoeker. Aanroepen met sendBeacon. */
export async function POST(req: Request) {
  if (coreConfigured() && !blocked(req, "reco-log", 120)) {
    const input = await readJson(req, recoLogSchema);
    if (input) await logRecommendations(input).catch(() => {});
  }
  return new Response(null, { status: 204 });
}
