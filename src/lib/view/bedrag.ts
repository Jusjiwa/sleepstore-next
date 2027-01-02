/** Bedrag op een kaart: alleen het getal, met een punt bij duizend. Zonder "SRD" en zonder "vanaf" (ontwerpregel). */
export const bedrag = (srd: number): string => String(srd).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
