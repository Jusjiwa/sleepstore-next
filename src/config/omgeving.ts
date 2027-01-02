// Waar draait dit? Alleen op de server gebruiken: in de browser bestaan deze variabelen niet.

/**
 * Mogen de ingebouwde koers (39 en 0,92) en het bezorgbedrag uit het ontwerp ($10) getoond worden? Wel in de demo en op een
 * Vercel preview, nooit in de echte winkel: daar komen ze uit WooCommerce, of ze staan er niet.
 */
export const vasteBedragen = (): boolean => process.env.DEMO_MODE?.trim() !== "false" || process.env.VERCEL_ENV === "preview";
