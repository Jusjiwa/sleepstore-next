// Actuele voorraad per product en variant: GET /api/voorraad?ids=7431,7432. Openbare winkelgegevens, niets over een klant.
import type { NextRequest } from "next/server";
import { ALL_PRODUCT_IDS } from "@/config/structure";
import { getCatalog } from "@/lib/catalog/source";
import { MAX_VOORRAAD_IDS, voorraadHref, type VoorraadRij } from "@/lib/catalog/voorraad";
import { getEnv } from "@/lib/server/env";
import { getStock } from "@/lib/server/modules";
import { refuse } from "@/lib/server/request";

const KNOWN: ReadonlySet<number> = new Set(ALL_PRODUCT_IDS);

/** In de demo is er geen winkel om het aan te vragen: dan de momentopname. */
const demo = async (): Promise<VoorraadRij[]> =>
  (await getCatalog()).map((p) => {
    const rij = (x: { id: number; stockStatus: string; stockLeft?: number }) => ({ id: x.id, inStock: x.stockStatus !== "outofstock", low: x.stockLeft !== undefined });
    return { ...rij(p), variations: p.variations.map(rij) };
  });

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("ids") ?? "";
  const ids = /^\d{1,9}(,\d{1,9})*$/.test(raw) ? raw.split(",").map(Number) : [];
  if (!ids.length || ids.length > MAX_VOORRAAD_IDS || !ids.every((id) => KNOWN.has(id))) return refuse(400, "validation", "Onbekend product.");
  // Eén adres per antwoord: een andere volgorde, een dubbel nummer of iets extra's in het adres zou de bewaarde kopie omzeilen.
  if ([...req.nextUrl.searchParams.keys()].join() !== "ids") return refuse(400, "validation", "Onbekende vraag.");
  const adres = voorraadHref(ids);
  if (!adres.endsWith(`=${raw}`)) return new Response(null, { status: 308, headers: { Location: adres, "Cache-Control": "public, max-age=0, s-maxage=86400" } });
  const all = getEnv().demoMode ? await demo() : ((await getStock())?.products ?? null);
  if (!all) return refuse(503, "unavailable", "De voorraad is nu niet op te vragen.");
  // Alleen de velden uit het type, in de volgorde van de winkel. Vercel bewaart het antwoord een minuut voor iedereen.
  const wanted = new Set(ids);
  return Response.json({ ok: true, products: all.filter((p) => wanted.has(p.id)) }, { headers: { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=300" } });
}
