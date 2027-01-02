import "server-only";

/**
 * Mag het ontwerp van de sierkussens te zien zijn? Ze staan nog niet in WooCommerce, dus niet op de echte winkel; wel in
 * de demo en op een preview, zodat de eigenaar het ontwerp ziet. Zodra ze te koop zijn verdwijnt dit bestand, samen met
 * de ontwerpdata in producten.ts.
 */
export const TOON_SIERKUSSENS = process.env.VERCEL_ENV !== "production";
