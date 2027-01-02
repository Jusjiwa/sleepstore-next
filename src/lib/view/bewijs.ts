// Regels voor het betaalbewijs in de browser, vóór het versturen. De server kijkt daarna zelf naar de inhoud van het
// bestand (docs/contracts/betaalbewijs.md). Getest in tests/betalen.test.ts.

/** Hooguit 4 MB. Foto's maakt de site eerst kleiner; pdf's gaan zoals ze zijn. */
export const MAX_BEWIJS = 4 * 1024 * 1024;
/** Wat de bestandskiezer aanbiedt. Op een iPhone heeft een heic soms geen type, vandaar ook de namen. */
export const BEWIJS_SOORTEN = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,.pdf";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]);

export type BewijsFout = "groot" | "soort" | "verbinding";
export const BEWIJS_FOUT: Record<BewijsFout, string> = {
  groot: "Dit bestand is te groot. Maak een nieuwe foto of kies een kleiner bestand.",
  soort: "Dit bestand kunnen we niet lezen. Stuur een schermafbeelding of pdf.",
  verbinding: "Uploaden is niet gelukt. Probeer het opnieuw of stuur het via WhatsApp.",
};

/** null: dit bestand mag verstuurd worden. */
export function bewijsFout(bestand: { name: string; type: string; size: number }, max = MAX_BEWIJS): BewijsFout | null {
  const kent = bestand.type ? TYPES.has(bestand.type.toLowerCase()) : /\.(jpe?g|png|webp|hei[cf]|pdf)$/i.test(bestand.name);
  if (!kent || bestand.size === 0) return "soort";
  return bestand.size > max ? "groot" : null;
}

/** Waarom een medewerker de bon afkeurde. LET OP: eigen teksten, dit scherm is niet getekend. */
export const AFGEKEURD = {
  unreadable: "We kunnen je betaalbewijs niet lezen. Stuur een schermafbeelding of pdf.",
  amount: "Het bedrag op je betaalbewijs klopt niet. Controleer je betaling en stuur een nieuw bewijs.",
  missing: "We hebben je betaling niet ontvangen. Controleer je betaling en stuur een nieuw bewijs.",
} as const;
export type Afkeuring = keyof typeof AFGEKEURD;
