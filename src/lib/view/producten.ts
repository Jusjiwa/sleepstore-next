// Van de catalogus naar de vaste productrijen van de homepage (en /ontwikkel).
import "server-only";
import { KUSSENKAARTEN } from "@/content/producten";
import { winkel } from "@/lib/catalog";
import { kaartenIn, type WinkelKaart } from "@/lib/catalog/winkel";
import type { CardProduct } from "./types";

/** Korte regel van een hoofdkussen op de homepage en in het menu; andere producten hebben er daar geen. */
export const korteRegel = (k: Pick<WinkelKaart, "sleutel">): string | undefined => KUSSENKAARTEN[k.sleutel]?.kort;

const metKorteRegel = (k: WinkelKaart): CardProduct => ({ ...k, regel: korteRegel(k) });

/** Hoofdkussens, sierkussens en lakensets in de volgorde van Paper. Sierkussens zijn leeg op de echte winkel zolang ze daar niet bestaan. */
export async function productrijen(): Promise<Record<"hoofdkussens" | "sierkussens" | "lakensets", CardProduct[]>> {
  const w = await winkel();
  const rij = (slug: "hoofdkussens" | "sierkussens" | "lakensets") => kaartenIn(w, slug).map(metKorteRegel);
  return { hoofdkussens: rij("hoofdkussens"), sierkussens: rij("sierkussens"), lakensets: rij("lakensets") };
}
