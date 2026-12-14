// Zoeken in de eigen winkelstructuur: naam, categorie, soort en kleur. Geen zoekdienst nodig, alles staat al in de code.
import { CATEGORIES, type Family } from "@/config/structure";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ");
/** Meervoud en spelling: "hoeslakens" vindt "hoeslaken", "percal" vindt "percale". */
const stem = (w: string) => w.replace(/(en|s)$/, "");

export function familyText(f: Family): string {
  const c = CATEGORIES.find((x) => x.slug === f.category);
  const t = c?.types?.find((x) => x.slug === f.type);
  return norm([f.title, f.tagline, c?.title, c?.singular, t?.title, ...f.members.map((m) => m.color)].join(" "));
}

export function matches(f: Family, query: string): boolean {
  const words = norm(query).split(/\s+/).filter((w) => w.length > 1).map(stem);
  if (!words.length) return false;
  const text = familyText(f);
  return words.every((w) => text.includes(w));
}
