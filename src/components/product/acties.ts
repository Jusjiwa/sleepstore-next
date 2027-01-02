"use server";
// Voor het seintje op een uitverkochte productpagina. Die pagina staat vooraf klaar en leest zelf nooit een sessie; de browser vraagt
// dit pas op als het formulier in beeld staat en hier eerder is ingelogd.
import { getMe } from "@/lib/server/account";

/** Het eigen nummer van wie is ingelogd, met landcode. Leeg zonder sessie of zonder nummer. */
export async function eigenNummer(): Promise<string> {
  const me = await getMe().catch(() => null);
  return me ? (me.verifiedPhone ?? me.phone) : "";
}
