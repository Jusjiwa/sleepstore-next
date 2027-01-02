// Teksten rond voorraad, letterlijk uit Paper en de overdracht.
import type { Voorraad } from "@/lib/catalog/winkel";

/** null: voor nalevering is geen tekst getekend. */
export const VOORRAADTEKST: Record<Voorraad, string | null> = { "op-voorraad": "Op voorraad", "bijna-uitverkocht": "Let op, bijna uitverkocht!", uitverkocht: "Uitverkocht", nalevering: null };

export type Uitverkocht = "kussen" | "kleur" | "maat" | "product";
const WAT: Record<Uitverkocht, string> = { kussen: "dit kussen", kleur: "deze kleur", maat: "deze maat", product: "dit product" };

/** Het formulier "Geef me een seintje" op een uitverkochte productpagina. */
export const seintje = (wat: Uitverkocht) => ({
  kop: "Uitverkocht",
  tekst: `Laat je WhatsApp nummer achter. Je krijgt één bericht zodra ${WAT[wat]} weer op voorraad is.`,
  veld: "WhatsApp nummer",
  knop: "Geef me een seintje",
  gelukt: "Gelukt. Je krijgt een WhatsApp bericht zodra dit product weer op voorraad is.",
  foutNummer: "Vul een geldig WhatsApp nummer in.",
  foutVerbinding: "We konden je aanmelding niet versturen. Controleer je internetverbinding en probeer het opnieuw.",
});

/** "140 × 200 cm · Uitverkocht" in de maatlijst. */
export const maatUitverkocht = (maat: string) => `${maat} · Uitverkocht`;
/** "Paars, uitverkocht" voor wie het bolletje niet ziet. */
export const kleurUitverkocht = (kleur: string) => `${kleur}, uitverkocht`;

export const KIES_JE_MAAT = "Kies je maat";
export const MAATHULP = "Maathulp";
export const IN_WINKELMAND = "In winkelmand";
