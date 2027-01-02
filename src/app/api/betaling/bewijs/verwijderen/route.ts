import { z } from "zod";
import { accessSchema, ownProofSchema, removeProof } from "@/lib/server/payment";
import { blocked, failed, json, readJson, refuse } from "@/lib/server/request";

const schema = z.object({ access: accessSchema, ...ownProofSchema.shape });

/** Eigen betaalbewijs weghalen: { access: { order, key of code }, proof, token? }. Zonder token alleen ingelogd. */
export async function POST(req: Request) {
  const stop = blocked(req, "betaling", 60);
  if (stop) return stop;
  const input = await readJson(req, schema);
  if (!input) return refuse(404, "ssc_not_found", "We kunnen deze bestelling niet tonen.");
  try {
    await removeProof(input.access, input);
    return json(200, { ok: true });
  } catch (e) {
    return failed(e);
  }
}
