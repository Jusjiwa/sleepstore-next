// WooCommerce webhook (product aangemaakt, bijgewerkt of verwijderd): ververst de productgegevens van de site.
// Alleen met een geldige handtekening (X-WC-Webhook-Signature over de ruwe body).
import { revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/catalog/source";
import { getEnv } from "@/lib/server/env";
import { verifyWooSignature } from "@/lib/server/woo";

export async function POST(req: Request) {
  const raw = await req.text();
  // WooCommerce stuurt bij het aanmaken van de webhook een ping zonder handtekening: beantwoorden zonder iets te doen.
  if (!req.headers.get("x-wc-webhook-signature") && /^webhook_id=\d+$/.test(raw.trim())) return new Response("ok");
  if (!verifyWooSignature(raw, req.headers.get("x-wc-webhook-signature"), getEnv().woo.webhookSecret)) return new Response("invalid", { status: 401 });
  const topic = req.headers.get("x-wc-webhook-topic") ?? "";
  if (topic.startsWith("product.")) revalidateTag(CATALOG_TAG, "max");
  return new Response("ok");
}
