// Regels voor het betaalbewijs in de browser, vóór het versturen. De server kijkt daarna zelf naar de inhoud van het
// bestand (docs/contracts/betaalbewijs.md). Getest in tests/betalen.test.ts.
import { PROOF_ACCEPT, PROOF_MAX_BYTES, PROOF_TOO_LARGE, receivedLabel, type PaymentProof, type ProofReason } from "@/lib/payment";

/**
 * Wat de bestandskiezer aanbiedt. Zonder heic: dan maakt een iPhone er zelf een jpg van, en die kan de browser wel verkleinen. Komt er
 * toch een heic binnen, dan nemen wij en de server hem gewoon aan.
 */
export const BEWIJS_SOORTEN = "image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf";
const TYPES = new Set(PROOF_ACCEPT.split(","));

export type BewijsFout = "groot" | "soort" | "verbinding";
export const BEWIJS_FOUT: Record<BewijsFout, string> = {
  groot: PROOF_TOO_LARGE,
  soort: "Dit bestand kunnen we niet lezen. Stuur een schermafbeelding of pdf.",
  verbinding: "Uploaden is niet gelukt. Probeer het opnieuw of stuur het via WhatsApp.",
};

/** null: dit bestand mag verstuurd worden. */
export function bewijsFout(bestand: { name: string; type: string; size: number }, max = PROOF_MAX_BYTES): BewijsFout | null {
  const kent = bestand.type ? TYPES.has(bestand.type.toLowerCase()) : /\.(jpe?g|png|webp|hei[cf]|pdf)$/i.test(bestand.name);
  if (!kent || bestand.size === 0) return "soort";
  return bestand.size > max ? "groot" : null;
}

/** Mag een te grote foto er toch in, omdat de browser hem kleiner kan maken? Een heic en een pdf gaan zoals ze zijn. */
export const teVerkleinen = (bestand: { type: string }) => /^image\/(jpeg|png|webp)$/i.test(bestand.type);

/** Een fout van de server: een van onze eigen teksten, of anders precies wat de server zegt. */
export function uploadFout(code: string, message: string): { fout: BewijsFout; tekst?: string } {
  if (code === "ssc_proof_size") return { fout: "groot" };
  if (code === "ssc_proof_type" || code === "ssc_proof_unreadable") return { fout: "soort" };
  if (code === "network" || code === "ssc_busy" || code === "ssc_db" || code === "ssc_error") return { fout: "verbinding" };
  return { fout: "verbinding", tekst: message };
}

/** Waarom een medewerker de bon afkeurde. LET OP: eigen teksten, dit scherm is niet getekend. */
export const AFGEKEURD: Record<ProofReason, string> = {
  unreadable: "We kunnen je betaalbewijs niet lezen. Stuur een schermafbeelding of pdf.",
  amount: "Het bedrag op je betaalbewijs klopt niet. Controleer je betaling en stuur een nieuw bewijs.",
  missing: "We hebben je betaling niet ontvangen. Controleer je betaling en stuur een nieuw bewijs.",
};

export type BewijsStand =
  | { soort: "leeg" }
  | { soort: "bezig"; naam: string; /** 0 tot 1 */ deel: number }
  | {
      soort: "ontvangen";
      /** Bestandsnaam; alleen direct na het uploaden bekend. */
      naam?: string;
      pdf?: boolean;
      /** Adres van het voorbeeld (URL.createObjectURL). Alleen direct na het uploaden. */
      voorbeeld?: string;
      /** "2 januari, 14:10": bij later terugkomen, zonder voorbeeld. */
      op?: string;
      /** Vervangen en verwijderen kan niet (meer). */
      vast?: boolean;
      /** Vervangen of verwijderen lukte niet: dit bewijs hangt er nog. */
      melding?: string;
    }
  | { soort: "fout"; fout: BewijsFout; /** Wat de server zei, als dat iets anders is. */ tekst?: string }
  /** Eigen uitwerking: een medewerker keurde de bon af, dus het uploadvak komt terug. */
  | { soort: "afgekeurd"; reden: ProofReason };

/**
 * Wat er volgens de winkel aan bewijzen hangt. `eigen` is het bewijs dat deze browser zelf stuurde (sessionStorage); een ingelogde
 * klant mag elk eigen bewijs wijzigen. Het nummer erbij is het bewijs dat te vervangen is.
 */
export function standVan(proofs: PaymentProof[], eigen: number | null, ingelogd: boolean): { stand: BewijsStand; id: number | null } {
  const nieuwste = [...proofs].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const mag = (p: PaymentProof) => p.status === "new" && p.mine && (p.id === eigen || ingelogd);
  const goed = nieuwste.filter((p) => p.status !== "rejected");
  const p = goed.find(mag) ?? goed[0];
  if (p) return { stand: { soort: "ontvangen", op: receivedLabel(p.at), pdf: p.pdf, vast: !mag(p) }, id: mag(p) ? p.id : null };
  return { stand: nieuwste[0] ? { soort: "afgekeurd", reden: nieuwste[0].reason ?? "unreadable" } : { soort: "leeg" }, id: null };
}
