// Controle van het afrekenformulier in de browser. De server controleert alles opnieuw. Getest in tests/betalen.test.ts.
import { phoneProblem } from "@/lib/phone";

export interface Gegevens {
  voornaam: string;
  achternaam: string;
  telefoon: string;
  email: string;
}
export type Fouten = Partial<Record<keyof Gegevens | "straat", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const veldFout: Record<keyof Gegevens, (waarde: string) => string | undefined> = {
  voornaam: (w) => (w.trim() ? undefined : "Vul je voornaam in."),
  achternaam: (w) => (w.trim() ? undefined : "Vul je achternaam in."),
  telefoon: (w) => phoneProblem(w) ?? undefined,
  email: (w) => (EMAIL.test(w.trim()) ? undefined : "Vul een geldig e-mailadres in."),
};

export function controleer(gegevens: Gegevens, straat: string | null): Fouten {
  const fouten: Fouten = {};
  for (const veld of Object.keys(veldFout) as (keyof Gegevens)[]) {
    const fout = veldFout[veld](gegevens[veld]);
    if (fout) fouten[veld] = fout;
  }
  if (straat !== null && !straat.trim()) fouten.straat = "Vul je straat en huisnummer in.";
  return fouten;
}

/** Hoeveel punten er in één keer af kunnen: hele honderdtallen, en de korting blijft altijd onder het bedrag van de producten. */
export const puntenInzet = (saldo: number, productenCents: number): number => 100 * Math.max(0, Math.min(Math.floor(saldo / 100), Math.ceil(productenCents / 500) - 1));
/** 100 punten is $5. */
export const puntenKorting = (punten: number): number => punten * 5;
