// Wat de winkelmand en het afrekenen van de winkel willen weten: GET /afrekenen/mand?r=7431:7434,23160:0. Alleen lezen.
import type { NextRequest } from "next/server";
import { winkel } from "@/lib/catalog";
import { readSession } from "@/lib/server/session";
import { leesMand, mandinfo, type Mandinfo } from "@/lib/view/mandinfo";

export async function GET(req: NextRequest) {
  const mand = leesMand(req.nextUrl.searchParams.get("r") ?? "");
  const [w, sessie] = await Promise.all([winkel(), readSession()]);
  const antwoord: Mandinfo = { ingelogd: sessie !== null, ...mandinfo(w, mand) };
  return Response.json(antwoord, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
