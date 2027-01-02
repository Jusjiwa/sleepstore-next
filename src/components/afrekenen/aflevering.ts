"use client";
import { loadPixel, trackOrderSubmitted } from "@/lib/meta-client";

const HOOGSTENS_MS = 1500;
/** Zo lang krijgt het script om het verzoek te versturen nadat het de wachtrij heeft opgepakt. */
const VERSTUREN_MS = 300;
const even = (ms: number) => new Promise<void>((klaar) => setTimeout(klaar, ms));

/**
 * Meldt OrderSubmitted en wacht kort tot hij weg is. Hierna laadt het betaalscherm als nieuwe pagina: een melding die dan nog in
 * de wachtrij staat is weg. Het wachten stopt altijd na anderhalve seconde en gooit nooit een fout. Staat meten uit, dan is er
 * niets om op te wachten.
 */
export async function meldBestelling(order: { orderNumber: string; totalCents: number }): Promise<void> {
  try {
    trackOrderSubmitted(order);
    const w = window as Window & { google_tag_manager?: unknown };
    if (!w.fbq && !w.gtag) return;
    loadPixel(); // doet niets als het script al geladen wordt
    const weg = () => (!w.fbq || !!w.fbq.callMethod) && (!w.gtag || !!w.google_tag_manager);
    const einde = performance.now() + HOOGSTENS_MS;
    while (!weg() && performance.now() < einde) await even(50);
    await even(Math.max(0, Math.min(VERSTUREN_MS, einde - performance.now())));
  } catch {
    /* meten houdt een bestelling nooit tegen */
  }
}
