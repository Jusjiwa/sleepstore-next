import { z } from "zod";
import { accessSchema, restoreOrder } from "@/lib/server/payment";
import { blocked, failed, json, readJson, refuse } from "@/lib/server/request";

/** Vervallen bestelling terughalen: { access: { order, key } }. Met een betaalcode kan dit nooit. */
export async function POST(req: Request) {
  const stop = blocked(req, "betaling", 60);
  if (stop) return stop;
  const access = (await readJson(req, z.object({ access: accessSchema })))?.access;
  if (!access || !("key" in access)) return refuse(404, "ssc_not_found", "We kunnen deze bestelling niet tonen.");
  try {
    return json(200, { ok: true, view: await restoreOrder(access) });
  } catch (e) {
    return failed(e);
  }
}
