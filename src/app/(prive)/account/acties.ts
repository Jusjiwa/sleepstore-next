"use server";
// Wat de klant in Mijn account zelf wijzigt. De klant komt altijd uit de eigen sessie, nooit uit het verzoek.
// Nummer en mailadres wijzigen gaat met codes, via /api/account/login.
import { z } from "zod";
import { mutatie, winkelcode } from "@/components/account/omzetten";
import type { PuntenMutatie, Winkelcode } from "@/components/account/Punten";
import { redeemMyPoints, updateMe } from "@/lib/server/account";
import { CoreError } from "@/lib/server/core";
import { getShopRates } from "@/lib/server/modules";
import { clearSession } from "@/lib/server/session";

export type Mislukt = { ok: false; code: string; message: string };

/** Alleen een antwoord van Core is voor de klant bedoeld; al het andere is een bug en gaat door naar Next. */
function mislukt(e: unknown): Mislukt {
  if (!(e instanceof CoreError)) throw e;
  return { ok: false, code: e.code, message: e.message };
}

export async function uitloggen(): Promise<void> {
  await clearSession();
}

const naam = z.string().trim().min(1).max(60);
export async function bewaarNaam(invoer: { voornaam: string; achternaam: string }): Promise<{ ok: true } | Mislukt> {
  const r = z.object({ voornaam: naam, achternaam: naam }).safeParse(invoer);
  if (!r.success) return { ok: false, code: "validation", message: "Controleer wat je hebt ingevuld." };
  try {
    await updateMe({ firstName: r.data.voornaam, lastName: r.data.achternaam });
    return { ok: true };
  } catch (e) {
    return mislukt(e);
  }
}

/** sleutel: een uuid per druk op de knop. Dezelfde sleutel geeft altijd dezelfde code terug. */
export async function wisselIn(sleutel: string): Promise<{ ok: true; punten: number; code: Winkelcode; regel: PuntenMutatie | null } | Mislukt> {
  try {
    const [r, koers] = await Promise.all([redeemMyPoints(String(sleutel)), getShopRates()]);
    const nu = Math.floor(Date.now() / 1000);
    return { ok: true, punten: r.available, code: winkelcode(r, koers), regel: mutatie({ type: "redeemed", points: -r.cost, order: "", date: nu, availableAt: 0 }, r, koers, nu) };
  } catch (e) {
    return mislukt(e);
  }
}
