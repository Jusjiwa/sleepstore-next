import { SITE } from "@/config/site";
import { addStockAlert, stockAlertSchema } from "@/lib/server/modules";
import { coreConfigured } from "@/lib/server/env";
import { blocked, clientIp, failed, json, readJson, refuse } from "@/lib/server/request";

/** Een klant wil een WhatsApp bericht als een uitverkocht product weer binnen is. */
export async function POST(req: Request) {
  const stop = blocked(req, "stock-alert", 20);
  if (stop) return stop;
  if (!coreConfigured()) return refuse(503, "not_ready", `Dit kan nu niet. Bel ons gerust op ${SITE.phone.display}.`);
  const input = await readJson(req, stockAlertSchema);
  if (!input) return refuse(400, "validation", "Vul je WhatsApp nummer in en geef aan dat we je een bericht mogen sturen.");
  try {
    await addStockAlert(input, clientIp(req));
    return json(200, { ok: true });
  } catch (e) {
    return failed(e);
  }
}
