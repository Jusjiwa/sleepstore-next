// Waar draait dit? Alleen op de server gebruiken: in de browser bestaan deze variabelen niet.

/**
 * Eén regel: DEMO_MODE bepaalt waar koers en bezorgkosten vandaan komen, niet de plek waar de site draait.
 * - Demo: de ingebouwde koers (39 en 0,92, in lib/money.ts) en het bezorgbedrag uit het ontwerp ($10).
 * - DEMO_MODE=false: uit de gekoppelde winkel, ook op een Vercel preview tegen de testwinkel. Tot die voor het eerst antwoordt geldt
 *   de ingebouwde koers; een bezorgbedrag staat er dan niet.
 */
export const vasteBedragen = (): boolean => process.env.DEMO_MODE?.trim() !== "false";
