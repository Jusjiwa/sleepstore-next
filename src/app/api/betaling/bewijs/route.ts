// Betaalbewijs uploaden of een eigen bewijs vervangen. Het bestand komt kaal binnen (FormData) en gaat pas hier als base64 naar
// SleepStore Core. De site bewaart nooit een bestand, en logt er niets over.
import { PROOF_MAX_BYTES } from "@/lib/payment";
import { accessSchema, ownProofSchema, uploadProof } from "@/lib/server/payment";
import { blocked, failed, json, refuse } from "@/lib/server/request";

export const maxDuration = 30;

const HOUR = 60 * 60_000;
const tooLarge = () => refuse(413, "ssc_proof_size", "Dit bestand is te groot. Stuur een schermafbeelding.");

/** Velden: order, key of code, file. Bij vervangen ook replaceId en replaceToken (zonder token alleen ingelogd). */
export async function POST(req: Request) {
  const stop = blocked(req, "bewijs", 20, HOUR);
  if (stop) return stop;
  // Te groot weigeren voor het hele bestand gelezen is; 50 kB ruimte voor de andere velden.
  if (Number(req.headers.get("content-length") ?? 0) > PROOF_MAX_BYTES + 50_000) return tooLarge();
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof Blob)) return refuse(400, "validation", "Kies een foto, schermafbeelding of pdf.");
  const value = (k: string) => form.get(k) ?? undefined;
  const access = accessSchema.safeParse({ order: value("order"), ...(form.has("key") ? { key: value("key") } : {}), ...(form.has("code") ? { code: value("code") } : {}) });
  if (!access.success) return refuse(404, "ssc_not_found", "We kunnen deze bestelling niet tonen.");
  const replace = form.has("replaceId") ? ownProofSchema.safeParse({ proof: value("replaceId"), token: value("replaceToken") }) : null;
  if (replace && !replace.success) return refuse(404, "ssc_proof_gone", "Dit bewijs is er niet meer. Ververs de pagina.");
  if (file.size > PROOF_MAX_BYTES) return tooLarge();
  try {
    const done = await uploadProof(access.data, new Uint8Array(await file.arrayBuffer()), replace?.data);
    return json(201, { ok: true, ...done });
  } catch (e) {
    return failed(e);
  }
}
