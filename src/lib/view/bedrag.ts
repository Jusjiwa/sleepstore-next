import { usdCentsToSrd } from "@/lib/money";

/** Bedrag op een kaart: alleen het getal, met een punt bij duizend. Zonder "SRD" en zonder "vanaf" (ontwerpregel). */
export const bedrag = (srd: number): string => String(srd).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** "$89": nooit centen, ook niet als het bedrag er wel heeft (ontwerpregel). */
export const dollar = (cents: number): string => `$${String(Math.round(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

/** "SRD 3.471" en "($89)" los, want het tweede deel is kleiner en grijs. */
export const metMunt = (cents: number) => ({ srd: `SRD ${bedrag(usdCentsToSrd(cents))}`, usd: `(${dollar(cents)})` });
